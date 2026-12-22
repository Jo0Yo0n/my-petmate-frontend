import { expect, jest, test } from '@jest/globals';
import { Redirect } from 'expo-router';
import { act } from 'react-test-renderer';
import * as SecureStore from 'expo-secure-store';
import { Alert } from 'react-native';
import ProfileScreen from '@/app/profile';
import { TestSessionProvider } from '../TestProviders';
import { Spinner, SpinnerProvider } from '@/components/Spinner';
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
  '로그아웃 서버 성공 여부가 %s여도 기기 토큰을 지우고 알림 없이 로그인 화면으로 가며 늦은 조회를 무시한다',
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
        <TestSessionProvider>
          <SpinnerProvider>
            <ProfileScreen />
          </SpinnerProvider>
        </TestSessionProvider>,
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
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
    expect(screen.root.findByType(Redirect).props.href).toBe('/login');
    // 확인 모달 한 번 외에는 알림이 없다.
    expect(alert).toHaveBeenCalledTimes(1);
    await act(async () =>
      resolveProfile(new Response(JSON.stringify(loginResponse.guardian))),
    );
    expect(screen.root.findByType(Redirect).props.href).toBe('/login');
  },
);

test('로그아웃 서버 응답을 기다리지 않고 기기 토큰을 지우면 로그인 화면으로 간다', async () => {
  // 응답 없는 요청의 타임아웃 타이머가 테스트 뒤에 남지 않게 한다.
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
      <TestSessionProvider>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </TestSessionProvider>,
    );
  });
  fetchMock.mockReturnValueOnce(new Promise<Response>(() => {}));
  press('로그아웃');
  const confirm = alert.mock.calls[0][2]?.find(
    ({ style }) => style === 'destructive',
  );
  await act(async () => confirm?.onPress?.());
  expect(fetchMock.mock.calls[2][0]).toBe(
    'http://localhost:8080/api/auth/logout',
  );
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
  // 확인 모달 한 번 외에는 알림이 없다.
  expect(alert).toHaveBeenCalledTimes(1);
});

test('기기 토큰 삭제에 실패하면 내 정보에 머물고, 다시 시도해 삭제되면 로그인 화면으로 간다', async () => {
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
      <TestSessionProvider>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </TestSessionProvider>,
    );
  });
  fetchMock
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  jest
    .mocked(SecureStore.deleteItemAsync)
    .mockRejectedValueOnce(new Error('keychain unavailable'));

  press('로그아웃');
  const confirm = alert.mock.calls[0][2]?.find(
    ({ style }) => style === 'destructive',
  );
  await act(async () => confirm?.onPress?.());

  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(screen.root.findAllByType(Redirect)).toHaveLength(0);
  expect(screen.root.findAllByType(Spinner)).toHaveLength(0);
  expect(JSON.stringify(screen.toJSON())).toContain('보리네');
  expect(alert).toHaveBeenCalledTimes(2);
  const [title, message, buttons] = alert.mock.calls[1];
  expect(title).toBe('로그아웃 실패');
  expect(message).toBe('로그아웃하지 못했어요. 다시 시도해 주세요.');
  expect(JSON.stringify(alert.mock.calls)).not.toMatch(
    /fixture-(access|refresh)|keychain unavailable/,
  );

  const retry = buttons?.find(({ text }) => text === '다시 시도');
  await act(async () => retry?.onPress?.());

  // 다시 시도는 서버 폐기부터 다시 실행한다.
  expect(
    fetchMock.mock.calls.filter(
      ([url]) => url === 'http://localhost:8080/api/auth/logout',
    ),
  ).toHaveLength(2);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(2);
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
  expect(alert).toHaveBeenCalledTimes(2);
});

test('로그아웃 진행 중 다시 누르면 요청을 한 번만 보낸다', async () => {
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
      <TestSessionProvider>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </TestSessionProvider>,
    );
  });
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  let finishDelete!: () => void;
  jest.mocked(SecureStore.deleteItemAsync).mockReturnValueOnce(
    new Promise<void>((done) => {
      finishDelete = done;
    }),
  );
  press('로그아웃');
  const confirm = alert.mock.calls[0][2]?.find(
    ({ style }) => style === 'destructive',
  );
  act(() => {
    void confirm?.onPress?.();
    void confirm?.onPress?.();
  });
  await act(async () => finishDelete());

  expect(
    fetchMock.mock.calls.filter(
      ([url]) => url === 'http://localhost:8080/api/auth/logout',
    ),
  ).toHaveLength(1);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
});
