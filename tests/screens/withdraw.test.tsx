import { expect, jest, test } from '@jest/globals';
import { Redirect } from 'expo-router';
import { act } from 'react-test-renderer';
import * as SecureStore from 'expo-secure-store';
import { Alert } from 'react-native';
import ProfileScreen from '@/app/profile';
import LoginScreen from '@/app/login';
import { selectIsAuthenticated, useSession } from '@/session/SessionProvider';
import { TestSessionProvider } from '../TestProviders';
import { Spinner, SpinnerProvider } from '@/components/Spinner';
import {
  flush,
  input,
  loginForm,
  mount,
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

const WITHDRAW = 'http://localhost:8080/api/guardians/me/withdraw';

function problem(status: number, code: string) {
  return new Response(
    JSON.stringify({
      type: 'urn:my-petmate:problem:fixture',
      title: 'fixture',
      detail: 'fixture',
      instance: '/api/guardians/me/withdraw',
      status,
      code,
      requestId: 'req-01ARZ3NDEKTSV4RRFFQ69G5FAV',
    }),
    {
      status,
      headers: {
        'Content-Type': 'application/problem+json',
        'My-Petmate-Request-Id': 'req-01ARZ3NDEKTSV4RRFFQ69G5FAV',
      },
    },
  );
}

function withdrawCalls(fetchMock: jest.SpiedFunction<typeof fetch>) {
  return fetchMock.mock.calls.filter(([url]) => url === WITHDRAW);
}

// 로그인한 뒤 내 정보 화면을 띄운다.
async function openProfile() {
  const fetchMock = mockLoginFetch().mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse)),
  );
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  loginForm();
  await act(async () => press('로그인'));
  // 로그인 응답의 보호자 정보가 캐시에 있어 내 정보를 다시 조회하지 않는다.
  await act(async () => {
    screen.update(
      <TestSessionProvider>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </TestSessionProvider>,
    );
  });
  return { fetchMock, alert };
}

type AlertSpy =
  ReturnType<typeof openProfile> extends Promise<infer T>
    ? T extends { alert: infer A }
      ? A
      : never
    : never;

function buttonOf(alert: AlertSpy, call: number, text: string) {
  const button = alert.mock.calls[call][2]?.find((b) => b.text === text);
  if (!button) throw new Error(`Alert button missing: ${text}`);
  return button;
}

async function confirmWithdraw(alert: AlertSpy) {
  press('탈퇴');
  await act(async () => buttonOf(alert, 0, '탈퇴').onPress?.());
}

test('탈퇴 확인에서 취소하면 요청을 보내지 않는다', async () => {
  const { fetchMock, alert } = await openProfile();
  press('탈퇴');
  const [title, message] = alert.mock.calls[0];
  expect(title).toBe('탈퇴');
  expect(message).toContain('복구할 수 없');
  expect(message).not.toMatch(/삭제/);
  await act(async () => buttonOf(alert, 0, '취소').onPress?.());
  expect(withdrawCalls(fetchMock)).toHaveLength(0);
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  expect(screen.root.findAllByType(Redirect)).toHaveLength(0);
});

test('탈퇴에 성공하면 body 없이 한 번 요청하고 기기 토큰을 지운 뒤 로그인으로 간다', async () => {
  const { fetchMock, alert } = await openProfile();
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  await confirmWithdraw(alert);

  const calls = withdrawCalls(fetchMock);
  expect(calls).toHaveLength(1);
  expect(calls[0][1]).toMatchObject({ method: 'POST' });
  expect(calls[0][1]?.body).toBeUndefined();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
  // 확인 모달 외에 프로필 화면의 알림은 없다. 작별 인사는 로그인 화면이 보여 준다.
  expect(alert).toHaveBeenCalledTimes(1);
});

function Screens() {
  const isAuthenticated = useSession(selectIsAuthenticated);
  return isAuthenticated ? <ProfileScreen /> : <LoginScreen />;
}

test('탈퇴하면 로그인 화면이 작별 인사를 한 번 보여 준다', async () => {
  const fetchMock = mockLoginFetch()
    .mockResolvedValueOnce(new Response(JSON.stringify(loginResponse)))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mount(<Screens />);
  input('이메일', 'mate@example.com');
  input('비밀번호', 'Pass123!');
  await act(async () => press('로그인'));
  await flush();

  press('탈퇴');
  await act(async () => buttonOf(alert, 0, '탈퇴').onPress?.());

  expect(withdrawCalls(fetchMock)).toHaveLength(1);
  expect(alert).toHaveBeenCalledTimes(2);
  expect(alert.mock.calls[1]).toEqual([
    '탈퇴 완료',
    '아쉽지만, 다음에 또 만나요.',
  ]);
});

test('탈퇴 확인을 연타해도 요청은 한 번만 나간다', async () => {
  // 응답 없는 요청의 타임아웃 타이머가 테스트 뒤에 남지 않게 한다.
  jest.useFakeTimers();
  const { fetchMock, alert } = await openProfile();
  fetchMock.mockReturnValueOnce(new Promise<Response>(() => {}));
  press('탈퇴');
  const confirm = buttonOf(alert, 0, '탈퇴');
  await act(async () => {
    confirm.onPress?.();
    confirm.onPress?.();
  });
  // Query는 진행 상태를 다음 틱에 알린다. 요청 타임아웃 타이머는 건드리지 않는다.
  await act(async () => jest.advanceTimersByTime(0));
  expect(withdrawCalls(fetchMock)).toHaveLength(1);
  expect(screen.root.findAllByType(Spinner)).toHaveLength(1);
});

test.each([
  ['통신 실패', () => Promise.reject(new TypeError('network'))],
  ['서버 오류', () => Promise.resolve(problem(500, 'INTERNAL_SERVER_ERROR'))],
])(
  '%s이면 결과 불명확으로 안내하고 세션을 지우지 않는다',
  async (_name, respond) => {
    const { fetchMock, alert } = await openProfile();
    fetchMock.mockImplementationOnce(respond as () => Promise<Response>);
    await confirmWithdraw(alert);

    expect(alert).toHaveBeenCalledTimes(2);
    expect(alert.mock.calls[1][0]).toBe('탈퇴 결과를 확인하지 못했어요');
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    expect(screen.root.findAllByType(Redirect)).toHaveLength(0);
    expect(JSON.stringify(screen.toJSON())).toContain('보리네');
  },
);

test('결과 불명확 뒤 다시 시도해 ACCOUNT_WITHDRAWN을 받으면 세션을 끝내고 기기 토큰을 지운다', async () => {
  const { fetchMock, alert } = await openProfile();
  fetchMock.mockResolvedValueOnce(problem(500, 'INTERNAL_SERVER_ERROR'));
  await confirmWithdraw(alert);
  fetchMock.mockResolvedValueOnce(problem(403, 'ACCOUNT_WITHDRAWN'));
  await act(async () => buttonOf(alert, 1, '다시 시도').onPress?.());

  expect(withdrawCalls(fetchMock)).toHaveLength(2);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
});

test('탈퇴 성공 뒤 기기 삭제에 실패하면 탈퇴 완료와 정리 실패를 알리고, 다시 시도로 끝낸다', async () => {
  const { fetchMock, alert } = await openProfile();
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  jest
    .mocked(SecureStore.deleteItemAsync)
    .mockRejectedValueOnce(new Error('keychain unavailable'));
  await confirmWithdraw(alert);

  expect(alert.mock.calls[1][0]).toBe('기기 정리 실패');
  expect(alert.mock.calls[1][1]).toContain('탈퇴는 끝났');
  expect(JSON.stringify(alert.mock.calls)).not.toMatch(
    /fixture-(access|refresh)|keychain unavailable/,
  );
  expect(screen.root.findAllByType(Redirect)).toHaveLength(0);

  await act(async () => buttonOf(alert, 1, '다시 시도').onPress?.());
  // 서버 요청은 다시 보내지 않고 기기 삭제만 다시 한다.
  expect(withdrawCalls(fetchMock)).toHaveLength(1);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(2);
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
});

test('응답을 기다리는 중 세션이 끝나면 늦은 성공 응답은 무시한다', async () => {
  const { fetchMock, alert } = await openProfile();
  let resolveWithdraw!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(
    new Promise((done) => {
      resolveWithdraw = done;
    }),
  );
  press('탈퇴');
  // 응답이 올 때까지 끝나지 않으므로 기다리지 않는다.
  await act(async () => {
    void buttonOf(alert, 0, '탈퇴').onPress?.();
  });
  // 응답이 오기 전에 다른 경로(로그아웃)로 세션이 끝난다.
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  press('로그아웃');
  await act(async () => buttonOf(alert, 1, '로그아웃').onPress?.());
  const deletedBefore = jest.mocked(SecureStore.deleteItemAsync).mock.calls
    .length;
  await act(async () => resolveWithdraw(new Response(null, { status: 204 })));

  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
  // 늦은 응답이 알림이나 추가 삭제를 만들지 않는다.
  expect(jest.mocked(SecureStore.deleteItemAsync).mock.calls.length).toBe(
    deletedBefore,
  );
  expect(alert).toHaveBeenCalledTimes(2);
});
