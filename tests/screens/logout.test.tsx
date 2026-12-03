import { expect, jest, test } from '@jest/globals';
import { Redirect } from 'expo-router';
import { act } from 'react-test-renderer';
import { Alert } from 'react-native';
import ProfileScreen from '../../src/app/profile';
import { SessionProvider } from '../../src/auth/SessionProvider';
import { SpinnerProvider } from '../../src/components/Spinner';
import {
  loginForm,
  loginResponse,
  mockLoginFetch,
  press,
  screen,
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

test.each([true, false])(
  '로그아웃 서버 성공 여부가 %s여도 알림 없이 로그인 화면으로 가고 늦은 조회를 무시한다',
  async (serverSucceeded) => {
    const fetchMock = mockLoginFetch().mockResolvedValueOnce(
      new Response(JSON.stringify(loginResponse)),
    );
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    loginForm();
    await act(async () => press('로그인'));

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
    fetchMock.mockResolvedValueOnce(
      new Response(null, { status: serverSucceeded ? 204 : 503 }),
    );
    press('로그아웃');
    const confirm = alert.mock.calls[0][2]?.find(
      ({ style }) => style === 'destructive',
    );
    await act(async () => confirm?.onPress?.());
    expect(fetchMock.mock.calls[2][0]).toBe(
      'http://localhost:8080/api/auth/logout',
    );
    expect(fetchMock.mock.calls[2][1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ refreshToken: 'fixture-refresh' }),
    });
    expect(screen.root.findByType(Redirect).props.href).toBe('/login');
    // 확인 모달 한 번 외에는 알림이 없다.
    expect(alert).toHaveBeenCalledTimes(1);
    await act(async () =>
      resolveProfile(new Response(JSON.stringify(loginResponse.guardian))),
    );
    expect(screen.root.findByType(Redirect).props.href).toBe('/login');
  },
);

test('로그아웃 응답이 10초 안에 오지 않으면 알림 없이 로그인 화면으로 간다', async () => {
  jest.useFakeTimers();
  const fetchMock = mockLoginFetch().mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse)),
  );
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  loginForm();
  await act(async () => press('로그인'));
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse.guardian)),
  );
  await act(async () => {
    screen.update(
      <SessionProvider>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </SessionProvider>,
    );
  });
  fetchMock.mockReturnValueOnce(new Promise<Response>(() => {}));
  press('로그아웃');
  const confirm = alert.mock.calls[0][2]?.find(
    ({ style }) => style === 'destructive',
  );
  act(() => {
    void confirm?.onPress?.();
  });
  expect(fetchMock.mock.calls[2][0]).toBe(
    'http://localhost:8080/api/auth/logout',
  );
  await act(async () => jest.advanceTimersByTime(9_999));
  expect(screen.root.findAllByType(Redirect)).toHaveLength(0);
  await act(async () => jest.advanceTimersByTime(1));
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
  // 확인 모달 한 번 외에는 알림이 없다.
  expect(alert).toHaveBeenCalledTimes(1);
});
