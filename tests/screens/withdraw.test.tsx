import { expect, jest, test } from '@jest/globals';
import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { act } from 'react-test-renderer';
import * as SecureStore from 'expo-secure-store';
import { Alert } from 'react-native';
import ProfileScreen from '@/app/profile';
import LoginScreen from '@/app/login';
import type { AuthSession } from '@/session/authSession';
import {
  selectIsAuthenticated,
  useAuthSession,
  useSession,
} from '@/session/SessionProvider';
import { TestSessionProvider } from '../TestProviders';
import { SpinnerProvider } from '@/components/Spinner';
import {
  flush,
  input,
  loginForm,
  mount,
  loginResponse,
  mockLoginFetch,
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

let auth: AuthSession;
function Probe() {
  const current = useAuthSession();
  useEffect(() => {
    auth = current;
  }, [current]);
  return null;
}

// 로그인한 뒤 내 정보 화면을 띄운다.
async function openProfile() {
  const fetchMock = mockLoginFetch().mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse)),
  );
  loginForm();
  await act(async () => press('로그인'));
  // 로그인 응답의 보호자 정보가 캐시에 있어 내 정보를 다시 조회하지 않는다.
  await act(async () => {
    screen.update(
      <TestSessionProvider>
        <SpinnerProvider>
          <Probe />
          <ProfileScreen />
        </SpinnerProvider>
      </TestSessionProvider>,
    );
  });
  return { fetchMock };
}

async function confirmWithdraw() {
  press('탈퇴');
  await act(async () => press('탈퇴하기'));
}

test('탈퇴 확인에서 취소하면 요청을 보내지 않는다', async () => {
  const { fetchMock } = await openProfile();
  press('탈퇴');
  expect(text()).toContain('정말 탈퇴할까요?');
  expect(text()).toContain('탈퇴하면 되돌릴 수 없어요.');
  press('취소');
  expect(withdrawCalls(fetchMock)).toHaveLength(0);
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  expect(screen.root.findAllByType(Redirect)).toHaveLength(0);
});

test('탈퇴에 성공하면 body 없이 한 번 요청하고 기기 토큰을 지운 뒤 로그인으로 간다', async () => {
  const { fetchMock } = await openProfile();
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  await confirmWithdraw();

  const calls = withdrawCalls(fetchMock);
  expect(calls).toHaveLength(1);
  expect(calls[0][1]).toMatchObject({ method: 'POST' });
  expect(calls[0][1]?.body).toBeUndefined();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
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

  await confirmWithdraw();

  expect(withdrawCalls(fetchMock)).toHaveLength(1);
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert.mock.calls[0]).toEqual([
    '탈퇴 완료',
    '아쉽지만, 다음에 또 만나요.',
  ]);
});

test('탈퇴 확인을 연타해도 요청은 한 번만 나간다', async () => {
  // 응답 없는 요청의 타임아웃 타이머가 테스트 뒤에 남지 않게 한다.
  jest.useFakeTimers();
  const { fetchMock } = await openProfile();
  fetchMock.mockReturnValueOnce(new Promise<Response>(() => {}));
  press('탈퇴');
  const confirm = screen.root.findAll(
    (node) =>
      typeof node.props.onPress === 'function' &&
      node.props.accessibilityLabel === '탈퇴하기',
  )[0].props.onPress;
  await act(async () => {
    confirm();
    confirm();
  });
  // Query는 진행 상태를 다음 틱에 알린다. 요청 타임아웃 타이머는 건드리지 않는다.
  await act(async () => jest.advanceTimersByTime(0));
  expect(withdrawCalls(fetchMock)).toHaveLength(1);
  expect(text()).toContain('탈퇴하는 중');
});

test.each([
  ['통신 실패', () => Promise.reject(new TypeError('network'))],
  ['서버 오류', () => Promise.resolve(problem(500, 'INTERNAL_SERVER_ERROR'))],
])(
  '%s이면 결과 불명확으로 안내하고 세션을 지우지 않는다',
  async (_name, respond) => {
    const { fetchMock } = await openProfile();
    fetchMock.mockImplementationOnce(respond as () => Promise<Response>);
    await confirmWithdraw();

    expect(text()).toContain('탈퇴 결과를 확인하지 못했어요.');
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    expect(screen.root.findAllByType(Redirect)).toHaveLength(0);
    expect(text()).toContain('보리네');
  },
);

test('결과 불명확 뒤 다시 시도해 ACCOUNT_WITHDRAWN을 받으면 세션을 끝내고 기기 토큰을 지운다', async () => {
  const { fetchMock } = await openProfile();
  fetchMock.mockResolvedValueOnce(problem(500, 'INTERNAL_SERVER_ERROR'));
  await confirmWithdraw();
  fetchMock.mockResolvedValueOnce(problem(403, 'ACCOUNT_WITHDRAWN'));
  await act(async () => press('다시 시도'));

  expect(withdrawCalls(fetchMock)).toHaveLength(2);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
});

test('탈퇴 성공 뒤 기기 삭제에 실패하면 탈퇴 완료와 정리 실패를 알리고, 다시 시도로 끝낸다', async () => {
  const { fetchMock } = await openProfile();
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  jest
    .mocked(SecureStore.deleteItemAsync)
    .mockRejectedValueOnce(new Error('keychain unavailable'));
  await confirmWithdraw();

  expect(text()).toContain('탈퇴는 끝났어요');
  expect(text()).toContain('이 기기의 로그인 정보를 지우지 못했어요.');
  // 이미 탈퇴했으므로 취소할 수 없다.
  expect(text()).not.toContain('취소');
  expect(text()).not.toMatch(/fixture-(access|refresh)|keychain unavailable/);
  expect(screen.root.findAllByType(Redirect)).toHaveLength(0);

  await act(async () => press('다시 시도'));
  // 서버 요청은 다시 보내지 않고 기기 삭제만 다시 한다.
  expect(withdrawCalls(fetchMock)).toHaveLength(1);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(2);
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
});

test('응답을 기다리는 중 세션이 끝나면 늦은 성공 응답은 무시한다', async () => {
  const { fetchMock } = await openProfile();
  let resolveWithdraw!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(
    new Promise((done) => {
      resolveWithdraw = done;
    }),
  );
  await confirmWithdraw();
  // 응답이 오기 전에 다른 경로(로그아웃)로 세션이 끝난다.
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  await act(async () => void (await auth.logout()));
  const deletedBefore = jest.mocked(SecureStore.deleteItemAsync).mock.calls
    .length;
  await act(async () => resolveWithdraw(new Response(null, { status: 204 })));

  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
  // 늦은 응답이 알림이나 추가 삭제를 만들지 않는다.
  expect(jest.mocked(SecureStore.deleteItemAsync).mock.calls.length).toBe(
    deletedBefore,
  );
});
