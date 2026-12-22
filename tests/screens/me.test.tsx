import { expect, jest, test } from '@jest/globals';
import { Redirect } from 'expo-router';
import { act } from 'react-test-renderer';
import { Alert, TextInput } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import LoginScreen from '@/app/login';
import ProfileScreen from '@/app/profile';
import { TestSessionProvider } from '../TestProviders';
import { Spinner, SpinnerProvider } from '@/components/Spinner';
import {
  loginForm,
  loginResponse,
  mockLoginFetch,
  mount,
  press,
  screen,
  text,
  waitFor,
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
  // useMutation은 요청 함수를 다음 마이크로태스크에 부른다.
  await act(async () => {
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
      <TestSessionProvider>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </TestSessionProvider>,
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
  await waitFor(() => expect(text()).toContain('조회한 닉네임'));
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

test('내 정보 조회가 세션 거부를 받으면 화면을 떠난 뒤 로그인 화면에서 안내를 한 번 보여 준다', async () => {
  const fetchMock = mockLoginFetch();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.mocked(SecureStore.setItemAsync).mockResolvedValue();
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(loginResponse)));
  loginForm();
  await act(async () => press('로그인'));

  const requestId = 'req-01ARZ3NDEKTSV4RRFFQ69G5FAV';
  fetchMock.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        type: 'urn:my-petmate:problem:auth-token-invalid',
        title: 'fixture',
        detail: 'fixture',
        instance: '/api/guardians/me',
        status: 401,
        code: 'AUTH_TOKEN_INVALID',
        requestId,
      }),
      {
        status: 401,
        headers: {
          'Content-Type': 'application/problem+json',
          'My-Petmate-Request-Id': requestId,
        },
      },
    ),
  );
  await act(async () => {
    screen.update(
      <TestSessionProvider>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </TestSessionProvider>,
    );
  });
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
  expect(alert).not.toHaveBeenCalled();

  await act(async () => {
    screen.update(
      <TestSessionProvider>
        <SpinnerProvider>
          <LoginScreen />
        </SpinnerProvider>
      </TestSessionProvider>,
    );
  });
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert).toHaveBeenCalledWith(
    '로그인 필요',
    '세션이 종료됐어요. 다시 로그인해 주세요.',
  );
});
