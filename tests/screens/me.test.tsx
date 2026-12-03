import { expect, jest, test } from '@jest/globals';
import { Redirect } from 'expo-router';
import { act } from 'react-test-renderer';
import { TextInput } from 'react-native';
import ProfileScreen from '../../src/app/profile';
import { SessionProvider } from '../../src/auth/SessionProvider';
import { Spinner, SpinnerProvider } from '../../src/components/Spinner';
import {
  loginForm,
  loginResponse,
  mockLoginFetch,
  mount,
  press,
  screen,
  text,
} from './helpers';

jest.mock('expo-router', () => ({
  Redirect: jest.fn(() => null),
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'when-unlocked-this-device-only',
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(() => new Promise(() => {})),
  deleteItemAsync: jest.fn(),
}));

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

test('중복 제출 없이 로그인하고 내 정보 조회 실패 후 재시도해 서버 응답을 표시한다', async () => {
  const fetchMock = mockLoginFetch();
  let resolve!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  loginForm();
  const button = () =>
    screen.root.findAllByProps({ accessibilityLabel: '로그인' })[0];
  const password = screen.root
    .findAllByType(TextInput)
    .find((node) => node.props.accessibilityLabel === '비밀번호')!;
  act(() => {
    button().props.onPress();
    password.props.onSubmitEditing();
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(button().props.disabled).toBe(true);
  expect(screen.root.findByType(Spinner).props.label).toBe('로그인 중이에요');

  await act(async () => resolve(new Response(JSON.stringify(loginResponse))));
  expect(screen.root.findByType(Redirect).props.href).toBe('/profile');
  let resolveProfile!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(
    new Promise((done) => {
      resolveProfile = done;
    }),
  );
  act(() => {
    screen.update(
      <SessionProvider>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </SessionProvider>,
    );
  });
  expect(screen.root.findByType(Spinner).props.label).toBe(
    '내 정보를 불러오는 중이에요',
  );
  expect(fetchMock.mock.calls[1][0]).toBe(
    'http://localhost:8080/api/guardians/me',
  );
  expect(
    new Headers(fetchMock.mock.calls[1][1]?.headers).get('Authorization'),
  ).toBe('Bearer fixture-access');
  await act(async () => resolveProfile(new Response(null, { status: 500 })));
  expect(text()).toContain('내 정보를 불러오지 못했어요.');
  fetchMock.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        ...loginResponse.guardian,
        nickname: '조회한 닉네임',
      }),
    ),
  );
  await act(async () => press('다시 시도'));
  expect(text()).toContain('조회한 닉네임');
  expect(text()).toContain('기본 프로필 이미지');
  expect(text()).toContain('서울특별시 마포구 연남동');
  expect(text()).toContain('토요일 09:00–10:00');
  expect(text()).not.toContain('fixture-access');
  expect(text()).not.toContain('fixture-refresh');
  expect(fetchMock).toHaveBeenCalledTimes(3);

  act(() => screen.unmount());
  mount(<ProfileScreen />);
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
});
