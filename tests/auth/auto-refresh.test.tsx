import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import {
  focusManager,
  QueryClient,
  useQueryClient,
} from '@tanstack/react-query';
import { guardianKeys, type Guardian } from '@/api/guardians';
import type { components } from '@/api/openapi';
import { RequestError } from '@/api/requestError';
import { createQueryClient } from '@/lib/queryClient';
import ProfileScreen from '@/app/profile';
import {
  createAuthSession,
  dataOrThrow,
  type AuthSession,
} from '@/session/authSession';
import { login as requestLogin } from '@/features/auth/login';
import {
  selectSessionNotice,
  useAuthSession,
  useSession,
} from '@/session/SessionProvider';
import { saveGuardian } from '@/features/guardian/saveGuardian';
import { useGuardianQuery } from '@/features/guardian/useGuardianQuery';
import {
  clearTestQueryClients,
  createTestQueryClient,
  TestSessionProvider,
} from '../TestProviders';
import { SpinnerProvider } from '@/components/Spinner';

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'when-unlocked-this-device-only',
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock('expo-router', () => ({ Redirect: jest.fn(() => null) }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
}));

const guardian: components['schemas']['Guardian'] = {
  id: '80f224bb-aea8-42e5-b11a-5b01f13189d2',
  email: 'mate@example.com',
  profileType: 'individual',
  gender: 'female',
  status: 'active',
  nickname: '보리네',
  discoveryStatus: 'searching',
  photoUrl: null,
  activityRegions: [],
  availableTimeSlots: [],
};
const tokens = (n: number) => ({
  accessToken: `fixture-access-${n}`,
  refreshToken: `fixture-refresh-${n}`,
});

const ok = (body: unknown) => new Response(JSON.stringify(body));
function problem(status: number, code: string) {
  const requestId = 'req-01ARZ3NDEKTSV4RRFFQ69G5FAV';
  return new Response(
    JSON.stringify({
      type: 'urn:my-petmate:problem:fixture',
      title: 'fixture',
      detail: 'fixture',
      instance: '/api/fixture',
      status,
      code,
      requestId,
    }),
    {
      status,
      headers: {
        'Content-Type': 'application/problem+json',
        'My-Petmate-Request-Id': requestId,
      },
    },
  );
}
const expired = () => problem(401, 'AUTH_TOKEN_EXPIRED');

// 서버 호출을 붙잡아 두고 테스트가 원하는 순서로 응답한다.
type Call = {
  path: string;
  authorization: string | null;
  body: unknown;
  respond: (response: Response) => Promise<void>;
  // 응답을 받지 못한 통신 실패. 서버 처리 여부는 앱이 알 수 없다.
  fail: () => Promise<void>;
};
let calls: Call[];
function holdFetch() {
  calls = [];
  jest.spyOn(globalThis, 'fetch').mockImplementation(
    (url, init) =>
      new Promise<Response>((resolve, reject) => {
        calls.push({
          path: String(url).replace('http://localhost', ''),
          authorization: new Headers(init?.headers).get('Authorization'),
          body:
            typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
          respond: async (response) => {
            resolve(response);
            await settle();
          },
          fail: async () => {
            reject(new TypeError('Network request failed'));
            await settle();
          },
        });
      }),
  );
}
const settle = () => new Promise((done) => setTimeout(done, 0));
const callsTo = (path: string) => calls.filter((call) => call.path === path);
const pending = (path: string) =>
  callsTo(path).filter((call) => !answered.has(call));
const answered = new Set<Call>();
async function answer(call: Call, response: Response | 'network-error') {
  answered.add(call);
  if (response === 'network-error') await call.fail();
  else await call.respond(response);
}

function signedIn() {
  const auth = createAuthSession();
  auth.start({ ...tokens(1), guardian });
  return auth;
}
const getMe = (auth: ReturnType<typeof createAuthSession>) =>
  auth.request('/api/guardians/me');

const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
beforeEach(() => {
  process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost';
  answered.clear();
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
  jest.mocked(SecureStore.setItemAsync).mockResolvedValue();
  jest.mocked(SecureStore.deleteItemAsync).mockResolvedValue();
  holdFetch();
});
afterEach(() => {
  jest.resetAllMocks();
  jest.restoreAllMocks();
  if (baseUrl === undefined) delete process.env.EXPO_PUBLIC_API_BASE_URL;
  else process.env.EXPO_PUBLIC_API_BASE_URL = baseUrl;
});

test('동시에 만료된 요청 세 개는 갱신 한 번을 공유하고 각각 한 번씩 재시도한다', async () => {
  const auth = signedIn();
  const results = [getMe(auth), getMe(auth), getMe(auth)];
  await settle();
  for (const call of pending('/api/guardians/me'))
    await answer(call, expired());

  expect(callsTo('/api/auth/refresh')).toHaveLength(1);
  await answer(callsTo('/api/auth/refresh')[0], ok(tokens(2)));

  expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
  const retries = pending('/api/guardians/me');
  expect(retries.map((call) => call.authorization)).toEqual([
    'Bearer fixture-access-2',
    'Bearer fixture-access-2',
    'Bearer fixture-access-2',
  ]);
  for (const call of retries) await answer(call, ok(guardian));

  expect((await Promise.all(results)).map((r) => r.kind)).toEqual([
    'success',
    'success',
    'success',
  ]);
  expect(callsTo('/api/guardians/me')).toHaveLength(6);
  expect(callsTo('/api/auth/refresh')).toHaveLength(1);
});

test('갱신 뒤 늦게 온 이전 토큰의 만료 응답은 새 갱신 없이 현재 토큰으로 재시도한다', async () => {
  const auth = signedIn();
  const first = getMe(auth);
  const late = getMe(auth);
  await settle();
  const [firstCall, lateCall] = pending('/api/guardians/me');

  await answer(firstCall, expired());
  await answer(callsTo('/api/auth/refresh')[0], ok(tokens(2)));
  await answer(callsTo('/api/guardians/me')[2], ok(guardian));
  expect((await first).kind).toBe('success');

  await answer(lateCall, expired());
  const retry = callsTo('/api/guardians/me')[3];
  expect(retry.authorization).toBe('Bearer fixture-access-2');
  await answer(retry, ok(guardian));

  expect((await late).kind).toBe('success');
  expect(callsTo('/api/auth/refresh')).toHaveLength(1);
});

test('재시도 뒤 또 만료되면 더 갱신하지 않고 실패한다', async () => {
  const auth = signedIn();
  const result = getMe(auth);
  await settle();
  await answer(pending('/api/guardians/me')[0], expired());
  await answer(callsTo('/api/auth/refresh')[0], ok(tokens(2)));
  await answer(pending('/api/guardians/me')[0], expired());

  expect(await result).toMatchObject({
    kind: 'http-error',
    error: { status: 401, code: 'AUTH_TOKEN_EXPIRED' },
  });
  expect(callsTo('/api/auth/refresh')).toHaveLength(1);
  expect(callsTo('/api/guardians/me')).toHaveLength(2);
});

test.each([
  [401, 'AUTH_REFRESH_INVALID'],
  [403, 'ACCOUNT_RESTRICTED'],
  [403, 'ACCOUNT_WITHDRAWN'],
])(
  '갱신이 %i %s로 거부되면 함께 기다린 요청 모두 거부를 받고 세션이 끝난다',
  async (status, code) => {
    const auth = signedIn();
    const results = [getMe(auth), getMe(auth)];
    await settle();
    for (const call of pending('/api/guardians/me'))
      await answer(call, expired());
    await answer(callsTo('/api/auth/refresh')[0], problem(status, code));

    for (const result of await Promise.all(results)) {
      expect(result).toMatchObject({
        kind: 'http-error',
        error: { status, code },
      });
    }
    expect(callsTo('/api/auth/refresh')).toHaveLength(1);
    expect(callsTo('/api/guardians/me')).toHaveLength(2);
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(auth.store.getState().tokens).toBeNull();
    expect(callsTo('/api/auth/logout')).toHaveLength(0);
  },
);

test('AUTH_TOKEN_INVALID를 받으면 갱신 없이 세션을 정리한다', async () => {
  const auth = signedIn();
  const result = getMe(auth);
  await settle();
  await answer(
    pending('/api/guardians/me')[0],
    problem(401, 'AUTH_TOKEN_INVALID'),
  );

  expect((await result).kind).toBe('http-error');
  expect(callsTo('/api/auth/refresh')).toHaveLength(0);
  expect(auth.store.getState().tokens).toBeNull();
  expect(callsTo('/api/auth/logout')).toHaveLength(0);
});

test('refresh 요청이 AUTH_TOKEN_EXPIRED를 받아도 갱신하지 않는다', async () => {
  const auth = createAuthSession();
  const result = auth.refresh('fixture-stored');
  await settle();
  await answer(callsTo('/api/auth/refresh')[0], expired());

  expect((await result).kind).toBe('http-error');
  expect(calls).toHaveLength(1);
});

// 화면 없이 Provider 값을 관찰하고, 로그인·로그아웃은 그 Provider의 세션으로 보낸다.
// 내 정보는 화면과 같은 useGuardianQuery로 읽는다.
let session: {
  guardian: Guardian | null;
  restoreStatus: string;
  sessionNotice: string | undefined;
  reload: () => Promise<boolean>;
};
let appAuth: AuthSession;
let queryClient: QueryClient;
function Probe() {
  const auth = useAuthSession();
  const client = useQueryClient();
  const query = useGuardianQuery();
  const restoreStatus = useSession((s) => s.restore.status);
  const sessionNotice = useSession(selectSessionNotice);
  useEffect(() => {
    session = {
      guardian: query.data ?? null,
      restoreStatus,
      sessionNotice,
      reload: () => query.refetch().then((result) => result.isSuccess),
    };
    appAuth = auth;
    queryClient = client;
  });
  return null;
}
let screen: ReactTestRenderer;
async function startApp(client?: QueryClient) {
  await act(async () => {
    screen = create(
      <TestSessionProvider client={client}>
        <Probe />
      </TestSessionProvider>,
    );
  });
}
afterEach(() => {
  act(() => screen?.unmount());
  clearTestQueryClients();
  // focusManager는 앱 전체에서 하나다. 다음 테스트에 남기지 않는다.
  focusManager.setFocused(undefined);
});
const credentials = { email: 'mate@example.com', password: 'fixture-pass' };

test('로그인이 AUTH_TOKEN_EXPIRED를 받아도 갱신하지 않는다', async () => {
  await startApp();
  const login = requestLogin(appAuth, credentials);
  await settle();
  await act(() => answer(callsTo('/api/auth/login')[0], expired()));

  await act(async () => {
    await login;
  });
  expect(calls).toHaveLength(1);
  expect(session.guardian).toBeNull();
});

test('로그아웃이 AUTH_TOKEN_EXPIRED를 받아도 갱신하지 않는다', async () => {
  await startApp();
  const login = requestLogin(appAuth, credentials);
  await settle();
  await act(() =>
    answer(callsTo('/api/auth/login')[0], ok({ ...tokens(1), guardian })),
  );
  await act(async () => {
    await login;
  });
  expect(session.guardian?.nickname).toBe('보리네');

  await act(async () => {
    expect(await appAuth.logout()).toBe(true);
  });
  await answer(callsTo('/api/auth/logout')[0], expired());

  expect(calls.map((call) => call.path)).toEqual([
    '/api/auth/login',
    '/api/auth/logout',
  ]);
  expect(session.guardian).toBeNull();
});

async function signInApp(client?: QueryClient) {
  await startApp(client);
  await logIn(1, guardian);
}
async function logIn(n: number, account: typeof guardian) {
  const login = requestLogin(appAuth, credentials);
  await settle();
  await act(() =>
    answer(
      pending('/api/auth/login')[0],
      ok({ ...tokens(n), guardian: account }),
    ),
  );
  await act(async () => {
    await login;
  });
}

test('내 정보 조회가 만료되면 갱신한 토큰으로 다시 조회해 화면 값을 바꾼다', async () => {
  await signInApp();
  let loaded!: Promise<boolean>;
  act(() => {
    loaded = session.reload();
  });
  await settle();
  await act(() => answer(pending('/api/guardians/me')[0], expired()));
  await act(() => answer(callsTo('/api/auth/refresh')[0], ok(tokens(2))));
  const retry = pending('/api/guardians/me')[0];
  expect(retry.authorization).toBe('Bearer fixture-access-2');
  await act(() =>
    answer(retry, ok({ ...guardian, nickname: '갱신 후 닉네임' })),
  );

  await act(async () => {
    expect(await loaded).toBe(true);
    // Query 캐시는 변경을 다음 틱에 구독자에게 알린다.
    await settle();
  });
  expect(session.guardian?.nickname).toBe('갱신 후 닉네임');
  expect(callsTo('/api/auth/refresh')).toHaveLength(1);
});

test.each([
  [401, 'AUTH_REFRESH_INVALID', '세션이 종료됐어요. 다시 로그인해 주세요.'],
  [403, 'ACCOUNT_RESTRICTED', '이용이 제한된 계정이에요.'],
  [403, 'ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.'],
])(
  '내 정보 조회 중 갱신이 %i %s로 거부되면 세션을 끝내고 로그인 안내를 남긴다',
  async (status, code, message) => {
    await signInApp();
    let loaded!: Promise<boolean>;
    act(() => {
      loaded = session.reload();
    });
    await settle();
    await act(() => answer(pending('/api/guardians/me')[0], expired()));
    await act(() =>
      answer(callsTo('/api/auth/refresh')[0], problem(status, code)),
    );

    await act(async () => {
      await loaded;
    });
    expect(session.guardian).toBeNull();
    expect(session.sessionNotice).toBe(message);
  },
);

test('보호 요청이 AUTH_TOKEN_INVALID로 세션을 끝내면 로그인 안내를 남기고 확인하면 지운다', async () => {
  await signInApp();
  act(() => {
    void session.reload();
  });
  await settle();
  await act(() =>
    answer(pending('/api/guardians/me')[0], problem(401, 'AUTH_TOKEN_INVALID')),
  );

  expect(session.guardian).toBeNull();
  expect(session.sessionNotice).toBe(
    '세션이 종료됐어요. 다시 로그인해 주세요.',
  );
  act(() => appAuth.clearNotice());
  expect(session.sessionNotice).toBeUndefined();
});

test('직접 로그아웃하면 로그인 안내를 남기지 않는다', async () => {
  await signInApp();
  await act(async () => {
    expect(await appAuth.logout()).toBe(true);
  });

  expect(session.guardian).toBeNull();
  expect(session.sessionNotice).toBeUndefined();
});

// 6b: 갱신 실패 종류별 처리. 실제 인증 코드에 fetch·SecureStore만 제어한다.
const serverError = () => problem(500, 'INTERNAL_SERVER_ERROR');
const sessionEndedNotice = '세션이 종료됐어요. 다시 로그인해 주세요.';
const storeFailureNotice =
  '로그인 정보를 기기에 저장하지 못했어요. 다시 로그인해 주세요.';

test.each([
  ['통신 실패', 'network-error' as const, { kind: 'network-error' }],
  [
    '500',
    serverError,
    {
      kind: 'http-error',
      error: { status: 500, code: 'INTERNAL_SERVER_ERROR' },
    },
  ],
])(
  '갱신이 %s이면 세션을 유지하고 원 요청은 갱신 실패 결과를 받는다',
  async (_, response, expected) => {
    const auth = signedIn();
    const results = [getMe(auth), getMe(auth)];
    await settle();
    for (const call of pending('/api/guardians/me'))
      await answer(call, expired());
    await answer(
      callsTo('/api/auth/refresh')[0],
      response === 'network-error' ? response : response(),
    );

    for (const result of await Promise.all(results))
      expect(result).toMatchObject(expected);
    expect(auth.store.getState().tokens?.refreshToken).toBe(
      'fixture-refresh-1',
    );
    expect(callsTo('/api/auth/refresh')).toHaveLength(1);
    expect(callsTo('/api/guardians/me')).toHaveLength(2);
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  },
);

test.each([
  ['토큰 쌍이 아니면', () => ok({ accessToken: 'x' })],
  ['본문 없는 204이면', () => new Response(null, { status: 204 })],
])(
  '갱신 응답이 %s 세션을 유지하고 원 요청은 성공으로 받지 않는다',
  async (_, response) => {
    const auth = signedIn();
    const result = getMe(auth);
    await settle();
    await answer(pending('/api/guardians/me')[0], expired());
    await answer(callsTo('/api/auth/refresh')[0], response());

    expect((await result).kind).toBe('invalid-json');
    expect(auth.store.getState().tokens?.refreshToken).toBe(
      'fixture-refresh-1',
    );
    expect(callsTo('/api/guardians/me')).toHaveLength(1);
  },
);

test('동시 만료 세 요청의 새 refresh 저장이 실패하면 재시도 없이 세션을 끝내고 기기 토큰을 지운다', async () => {
  const auth = signedIn();
  jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error());
  const results = [getMe(auth), getMe(auth), getMe(auth)];
  await settle();
  for (const call of pending('/api/guardians/me'))
    await answer(call, expired());
  await answer(callsTo('/api/auth/refresh')[0], ok(tokens(2)));

  expect((await Promise.all(results)).map((r) => r.kind)).toEqual([
    'session-ended',
    'session-ended',
    'session-ended',
  ]);
  expect(callsTo('/api/auth/refresh')).toHaveLength(1);
  expect(callsTo('/api/guardians/me')).toHaveLength(3);
  expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(auth.store.getState().tokens).toBeNull();
  expect(callsTo('/api/auth/logout')).toHaveLength(0);
});

test('두 요청이 함께 AUTH_TOKEN_INVALID를 받아도 기기 토큰 삭제는 한 번이다', async () => {
  const auth = signedIn();
  const results = [getMe(auth), getMe(auth)];
  await settle();
  for (const call of pending('/api/guardians/me'))
    await answer(call, problem(401, 'AUTH_TOKEN_INVALID'));
  await Promise.all(results);

  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(auth.store.getState().tokens).toBeNull();
});

// 내 정보 화면을 함께 그려 "다시 시도" 버튼과 로그인 안내를 확인한다.
// 로그인 응답이 넣은 캐시를 오래된 것으로 표시해 화면이 /me를 다시 조회하게 한다.
function profileApp(client: QueryClient, showProfile = true) {
  return (
    <TestSessionProvider client={client}>
      <SpinnerProvider>
        <Probe />
        {showProfile && <ProfileScreen />}
      </SpinnerProvider>
    </TestSessionProvider>
  );
}
async function signInProfile() {
  const client = createTestQueryClient();
  await act(async () => {
    screen = create(profileApp(client));
  });
  const login = requestLogin(appAuth, credentials);
  await settle();
  await act(() =>
    answer(callsTo('/api/auth/login')[0], ok({ ...tokens(1), guardian })),
  );
  await act(async () => {
    await login;
  });
  act(() => {
    void client.invalidateQueries({ queryKey: guardianKeys.all });
  });
  await settle();
  return client;
}
const shows = (label: string) =>
  screen.root.findAll((node) => node.props.accessibilityLabel === label)
    .length > 0;
// Query는 결과를 다음 틱에 알리므로 버튼이 그려질 때까지 기다렸다가 누른다.
async function waitForRetry() {
  for (let tick = 0; tick < 20 && !shows('다시 시도'); tick += 1)
    await settle();
  expect(shows('다시 시도')).toBe(true);
}
async function pressRetry() {
  await waitForRetry();
  const button = screen.root.findAll(
    (node) =>
      node.props.accessibilityLabel === '다시 시도' &&
      typeof node.props.onPress === 'function',
  )[0];
  act(() => button.props.onPress());
}

test.each([
  ['통신 실패', 'network-error' as const],
  ['500', serverError],
])(
  '내 정보 조회 중 갱신이 %s이면 다시 시도를 보여 주고 누르면 갱신을 한 번 더 보낸다',
  async (_, response) => {
    await signInProfile();
    await act(() => answer(pending('/api/guardians/me')[0], expired()));
    await act(() =>
      answer(
        callsTo('/api/auth/refresh')[0],
        response === 'network-error' ? response : response(),
      ),
    );

    expect(session.guardian).not.toBeNull();
    await waitForRetry();
    expect(callsTo('/api/auth/refresh')).toHaveLength(1);

    await pressRetry();
    await settle();
    await act(() => answer(pending('/api/guardians/me')[0], expired()));
    expect(callsTo('/api/auth/refresh')).toHaveLength(2);
  },
);

test('갱신이 통신 실패로 끝난 뒤 앱 복귀·화면 재진입으로는 refresh를 다시 보내지 않는다', async () => {
  const client = await signInProfile();
  await act(() => answer(pending('/api/guardians/me')[0], expired()));
  await act(() => answer(callsTo('/api/auth/refresh')[0], 'network-error'));

  act(() => focusManager.setFocused(false));
  act(() => focusManager.setFocused(true));
  await settle();
  // 내 정보 화면을 닫았다가 다시 연다.
  act(() => screen.update(profileApp(client, false)));
  act(() => screen.update(profileApp(client)));
  await settle();

  expect(callsTo('/api/auth/refresh')).toHaveLength(1);
  expect(callsTo('/api/guardians/me')).toHaveLength(1);
  expect(shows('다시 시도')).toBe(true);
});

test('오래된 내 정보는 앱으로 돌아오면 다시 조회한다', async () => {
  await signInProfile();
  await act(() => answer(pending('/api/guardians/me')[0], ok(guardian)));
  act(() => focusManager.setFocused(false));
  // staleTime(60초)이 지난 뒤 돌아온다.
  const now = Date.now();
  jest.spyOn(Date, 'now').mockReturnValue(now + 61_000);
  act(() => focusManager.setFocused(true));
  await settle();

  expect(pending('/api/guardians/me')).toHaveLength(1);
});

test('회전 응답을 받지 못한 뒤 다시 시도해 AUTH_REFRESH_INVALID를 받으면 세션을 끝내고 기기 토큰을 지운다', async () => {
  await signInProfile();
  await act(() => answer(pending('/api/guardians/me')[0], expired()));
  await act(() => answer(callsTo('/api/auth/refresh')[0], 'network-error'));
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();

  await pressRetry();
  await settle();
  await act(() => answer(pending('/api/guardians/me')[0], expired()));
  await act(() =>
    answer(
      callsTo('/api/auth/refresh')[1],
      problem(401, 'AUTH_REFRESH_INVALID'),
    ),
  );

  expect(session.guardian).toBeNull();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(session.sessionNotice).toBe(sessionEndedNotice);
});

test('내 정보 조회 중 새 refresh 저장이 실패하면 세션을 끝내고 저장 실패를 안내한다', async () => {
  await signInProfile();
  jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error());
  await act(() => answer(pending('/api/guardians/me')[0], expired()));
  await act(() => answer(callsTo('/api/auth/refresh')[0], ok(tokens(2))));

  expect(session.guardian).toBeNull();
  expect(callsTo('/api/guardians/me')).toHaveLength(1);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(session.sessionNotice).toBe(storeFailureNotice);
  expect(callsTo('/api/auth/logout')).toHaveLength(0);
});

// 보호 요청이 직접 받거나(me) 갱신이 받은(refresh) 세션 종료 응답
test.each([
  ['me', 401, 'AUTH_TOKEN_INVALID', sessionEndedNotice],
  ['me', 403, 'ACCOUNT_RESTRICTED', '이용이 제한된 계정이에요.'],
  ['me', 403, 'ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.'],
  ['refresh', 401, 'AUTH_REFRESH_INVALID', sessionEndedNotice],
  ['refresh', 403, 'ACCOUNT_RESTRICTED', '이용이 제한된 계정이에요.'],
  ['refresh', 403, 'ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.'],
])(
  '%s가 %i %s를 받으면 기기 토큰을 지우고 상태를 안내한다',
  async (route, status, code, notice) => {
    await signInProfile();
    if (route === 'me') {
      await act(() =>
        answer(pending('/api/guardians/me')[0], problem(status, code)),
      );
    } else {
      await act(() => answer(pending('/api/guardians/me')[0], expired()));
      await act(() =>
        answer(callsTo('/api/auth/refresh')[0], problem(status, code)),
      );
    }

    expect(session.guardian).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
    expect(session.sessionNotice).toBe(notice);
    expect(callsTo('/api/auth/logout')).toHaveLength(0);
  },
);

test.each([
  ['새 refresh 저장 실패', storeFailureNotice],
  ['401 AUTH_REFRESH_INVALID', sessionEndedNotice],
  ['401 AUTH_TOKEN_INVALID', sessionEndedNotice],
  ['403 ACCOUNT_RESTRICTED', '이용이 제한된 계정이에요.'],
  ['403 ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.'],
])('%s 뒤 기기 토큰 삭제가 실패해도 세션은 끝난다', async (cause, notice) => {
  await signInProfile();
  jest.mocked(SecureStore.deleteItemAsync).mockRejectedValue(new Error());
  const me = pending('/api/guardians/me')[0];
  if (cause === '새 refresh 저장 실패') {
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error());
    await act(() => answer(me, expired()));
    await act(() => answer(callsTo('/api/auth/refresh')[0], ok(tokens(2))));
  } else if (cause === '401 AUTH_REFRESH_INVALID') {
    await act(() => answer(me, expired()));
    await act(() =>
      answer(
        callsTo('/api/auth/refresh')[0],
        problem(401, 'AUTH_REFRESH_INVALID'),
      ),
    );
  } else {
    const [status, code] = cause.split(' ');
    await act(() => answer(me, problem(Number(status), code)));
  }

  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(session.guardian).toBeNull();
  expect(session.sessionNotice).toBe(notice);
});

test('AUTH_TOKEN_INVALID로 세션이 끝나면 앱을 다시 시작해도 복원하지 않는다', async () => {
  // 기기 저장소를 값 하나로 흉내 낸다.
  let stored: string | null = null;
  jest.mocked(SecureStore.setItemAsync).mockImplementation(async (_, value) => {
    stored = value;
  });
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async () => stored);
  jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async () => {
    stored = null;
  });
  await signInProfile();
  expect(stored).not.toBeNull();
  await act(() =>
    answer(pending('/api/guardians/me')[0], problem(401, 'AUTH_TOKEN_INVALID')),
  );
  expect(stored).toBeNull();

  act(() => screen.unmount());
  await startApp();

  expect(session.restoreStatus).toBe('done');
  expect(session.guardian).toBeNull();
  expect(callsTo('/api/auth/refresh')).toHaveLength(0);
});

// 6c: 로그아웃과 갱신의 경합. 실제 인증 코드에 fetch·SecureStore만 제어한다.

// 기기 저장소를 값 하나로 흉내 낸다. 저장은 finish를 부를 때 끝난다.
function holdStore() {
  const device: { stored: string | null; finish: (ok: boolean) => void } = {
    stored: null,
    finish: () => {},
  };
  jest.mocked(SecureStore.setItemAsync).mockImplementation(
    (_, value) =>
      new Promise<void>((resolve, reject) => {
        device.finish = (ok) => {
          if (ok) {
            device.stored = value;
            resolve();
          } else reject(new Error('keychain unavailable'));
        };
      }),
  );
  jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async () => {
    device.stored = null;
  });
  return device;
}
const logoutBody = () => callsTo('/api/auth/logout').map((call) => call.body);
const callOrder = (mock: unknown) =>
  jest.mocked(mock as () => void).mock.invocationCallOrder;

test('갱신 응답을 기다리는 중 로그아웃하면 갱신이 끝난 뒤 새 refresh로 서버 로그아웃을 보내고 기기 토큰을 지운다', async () => {
  const auth = signedIn();
  void getMe(auth);
  await settle();
  await answer(pending('/api/guardians/me')[0], expired());
  const loggedOut = auth.logout();
  await settle();
  expect(callsTo('/api/auth/logout')).toHaveLength(0);

  await answer(callsTo('/api/auth/refresh')[0], ok(tokens(2)));

  expect(await loggedOut).toBe(true);
  expect(logoutBody()).toEqual([{ refreshToken: 'fixture-refresh-2' }]);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(auth.store.getState().tokens).toBeNull();
});

test('갱신한 토큰을 저장하는 중 로그아웃하면 저장이 끝난 뒤 지워 기기에 토큰이 남지 않는다', async () => {
  const device = holdStore();
  const auth = signedIn();
  void getMe(auth);
  await settle();
  await answer(pending('/api/guardians/me')[0], expired());
  await answer(callsTo('/api/auth/refresh')[0], ok(tokens(2)));
  const loggedOut = auth.logout();
  await settle();
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();

  device.finish(true);

  expect(await loggedOut).toBe(true);
  expect(callOrder(SecureStore.deleteItemAsync)[0]).toBeGreaterThan(
    callOrder(SecureStore.setItemAsync)[0],
  );
  expect(device.stored).toBeNull();
  expect(logoutBody()).toEqual([{ refreshToken: 'fixture-refresh-2' }]);
});

test('갱신이 통신 실패로 끝나면 로그아웃은 기존 refresh로 서버 로그아웃을 보낸다', async () => {
  const auth = signedIn();
  void getMe(auth);
  await settle();
  await answer(pending('/api/guardians/me')[0], expired());
  const loggedOut = auth.logout();
  await settle();

  await answer(callsTo('/api/auth/refresh')[0], 'network-error');

  expect(await loggedOut).toBe(true);
  expect(logoutBody()).toEqual([{ refreshToken: 'fixture-refresh-1' }]);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
});

test('로그아웃 중 만료된 보호 요청은 새 갱신을 시작하지 않고 새 보호 요청은 보내지 않는다', async () => {
  let finishDelete!: () => void;
  jest.mocked(SecureStore.deleteItemAsync).mockReturnValueOnce(
    new Promise<void>((done) => {
      finishDelete = done;
    }),
  );
  const auth = signedIn();
  const sentBefore = getMe(auth);
  await settle();
  const loggedOut = auth.logout();
  await settle();

  await answer(pending('/api/guardians/me')[0], expired());
  expect(await sentBefore).toEqual({ kind: 'session-ended' });
  expect(await getMe(auth)).toEqual({ kind: 'session-ended' });

  finishDelete();
  expect(await loggedOut).toBe(true);
  expect(callsTo('/api/auth/refresh')).toHaveLength(0);
  expect(callsTo('/api/guardians/me')).toHaveLength(1);
});

test('로그아웃이 기다리던 갱신이 거부로 끝나면 서버 로그아웃 없이 로그아웃이 끝나고 종료 안내가 없다', async () => {
  const auth = signedIn();
  void getMe(auth);
  await settle();
  await answer(pending('/api/guardians/me')[0], expired());
  const loggedOut = auth.logout();
  await settle();

  await answer(
    callsTo('/api/auth/refresh')[0],
    problem(401, 'AUTH_REFRESH_INVALID'),
  );

  expect(await loggedOut).toBe(true);
  expect(callsTo('/api/auth/logout')).toHaveLength(0);
  expect(auth.store.getState().endedBy).toBeUndefined();
  expect(auth.store.getState().tokens).toBeNull();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
});

// 갱신 요청 하나와 같은 토큰의 다른 요청 하나를 만든다. 갱신의 새 refresh 저장은 붙잡아 둔다.
async function renewalStoringWhileRestricted() {
  const device = holdStore();
  const auth = signedIn();
  const renewed = getMe(auth);
  void getMe(auth);
  await settle();
  const [renewedCall, otherCall] = pending('/api/guardians/me');
  await answer(renewedCall, expired());
  await answer(callsTo('/api/auth/refresh')[0], ok(tokens(2)));
  await answer(otherCall, problem(403, 'ACCOUNT_RESTRICTED'));
  expect(auth.store.getState().tokens).toBeNull();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  return { auth, device, renewed };
}

test('갱신한 토큰을 저장하는 중 다른 요청의 거부로 세션이 끝나면 저장 뒤 기기 토큰을 다시 지운다', async () => {
  const { device, renewed } = await renewalStoringWhileRestricted();

  device.finish(true);

  expect(await renewed).toEqual({ kind: 'session-ended' });
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(2);
  expect(device.stored).toBeNull();
  expect(callsTo('/api/auth/logout')).toHaveLength(0);
});

test('갱신한 토큰을 저장하는 중 거부로 세션이 끝나고 새로 로그인한 뒤 이전 저장이 실패해도 새 로그인 토큰을 지우지 않는다', async () => {
  const { auth, device, renewed } = await renewalStoringWhileRestricted();
  // 새 로그인은 저장을 마친 뒤 세션을 시작한다.
  device.stored = 'fixture-refresh-3';
  auth.start({ ...tokens(3), guardian });

  device.finish(false);

  expect(await renewed).toEqual({ kind: 'session-ended' });
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(device.stored).toBe('fixture-refresh-3');
  expect(auth.store.getState().tokens?.refreshToken).toBe('fixture-refresh-3');
  expect(auth.store.getState().endedBy).toBeUndefined();
});

// 서버 계약 concurrent401Handling: 원 요청마다 갱신 한 번·재시도 한 번
test('갱신이 통신 실패로 끝난 뒤 늦게 온 만료 응답은 갱신을 한 번 더 보낸다', async () => {
  const auth = signedIn();
  const first = getMe(auth);
  const late = getMe(auth);
  await settle();
  const [firstCall, lateCall] = pending('/api/guardians/me');
  await answer(firstCall, expired());
  await answer(callsTo('/api/auth/refresh')[0], 'network-error');
  expect((await first).kind).toBe('network-error');

  await answer(lateCall, expired());

  expect(callsTo('/api/auth/refresh').map((call) => call.body)).toEqual([
    { refreshToken: 'fixture-refresh-1' },
    { refreshToken: 'fixture-refresh-1' },
  ]);
  await answer(callsTo('/api/auth/refresh')[1], ok(tokens(2)));
  const retry = pending('/api/guardians/me')[0];
  expect(retry.authorization).toBe('Bearer fixture-access-2');
  await answer(retry, ok(guardian));
  expect((await late).kind).toBe('success');
});

test('로그아웃을 두 번 불러도 서버 로그아웃과 기기 토큰 삭제는 한 번이다', async () => {
  const auth = signedIn();

  const results = await Promise.all([auth.logout(), auth.logout()]);

  expect(results).toEqual([true, true]);
  expect(callsTo('/api/auth/logout')).toHaveLength(1);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(auth.store.getState().tokens).toBeNull();
});

test('기기 토큰 삭제에 실패해 로그아웃이 안 되면 이후 보호 요청은 그대로 보낸다', async () => {
  jest
    .mocked(SecureStore.deleteItemAsync)
    .mockRejectedValueOnce(new Error('keychain unavailable'));
  const auth = signedIn();
  expect(await auth.logout()).toBe(false);

  const result = getMe(auth);
  await settle();
  await answer(pending('/api/guardians/me')[0], ok(guardian));

  expect((await result).kind).toBe('success');
});

// 보호자 정보는 Query 캐시에 있다. 세션이 바뀔 때 캐시가 섞이지 않는지 본다.
const cachedGuardians = (client: QueryClient) =>
  client
    .getQueryCache()
    .findAll({ queryKey: guardianKeys.all })
    .filter((query) => query.state.data !== undefined);

test('로그아웃하면 Query 캐시의 보호자 정보가 지워진다', async () => {
  const client = createTestQueryClient();
  await signInApp(client);
  expect(cachedGuardians(client)).toHaveLength(1);

  await act(async () => {
    expect(await appAuth.logout()).toBe(true);
  });

  expect(cachedGuardians(client)).toHaveLength(0);
});

test('서버 거부로 세션이 끝나면 Query 캐시의 보호자 정보가 지워진다', async () => {
  const client = createTestQueryClient();
  await signInApp(client);
  act(() => {
    void session.reload();
  });
  await settle();

  await act(() =>
    answer(pending('/api/guardians/me')[0], problem(401, 'AUTH_TOKEN_INVALID')),
  );

  expect(session.guardian).toBeNull();
  expect(cachedGuardians(client)).toHaveLength(0);
});

const otherAccount = {
  ...guardian,
  id: '0b6f3c1e-5d2a-4f7e-9c8b-1a2b3c4d5e6f',
  email: 'other@example.com',
  nickname: '새 계정',
};

test('로그아웃 전에 보낸 내 정보 조회 응답이 늦게 와도 다음 계정의 정보를 덮어쓰지 않는다', async () => {
  await signInApp();
  act(() => {
    void session.reload();
  });
  await settle();
  const lateMe = pending('/api/guardians/me')[0];
  await act(async () => {
    expect(await appAuth.logout()).toBe(true);
  });
  await logIn(2, otherAccount);

  await act(async () => {
    await answer(lateMe, ok({ ...guardian, nickname: '이전 응답' }));
    await settle();
  });

  expect(session.guardian?.nickname).toBe('새 계정');
});

test('로그아웃 전에 보낸 저장 응답이 늦게 와도 다음 계정의 정보를 덮어쓰지 않는다', async () => {
  await signInApp();
  act(() => {
    void saveGuardian(appAuth, queryClient, {
      nickname: '이전 저장',
      profileType: 'individual',
      gender: 'female',
      discoveryStatus: 'searching',
      activityRegionIds: [],
      availableTimeSlots: [],
    });
  });
  await settle();
  const lateSave = pending('/api/guardians/me')[0];
  await act(async () => {
    expect(await appAuth.logout()).toBe(true);
  });
  await logIn(2, otherAccount);

  await act(async () => {
    await answer(lateSave, ok({ ...guardian, nickname: '이전 저장' }));
    await settle();
  });

  expect(session.guardian?.nickname).toBe('새 계정');
});

test('저장이 성공한 뒤 늦게 온 이전 조회 응답이 저장 결과를 덮지 않는다', async () => {
  await signInApp();
  act(() => {
    void session.reload();
  });
  await settle();
  const lateMe = pending('/api/guardians/me')[0];
  let saved!: Promise<unknown>;
  act(() => {
    saved = saveGuardian(appAuth, queryClient, {
      nickname: '저장한 값',
      profileType: 'individual',
      gender: 'female',
      discoveryStatus: 'searching',
      activityRegionIds: [],
      availableTimeSlots: [],
    });
  });
  await settle();
  const save = pending('/api/guardians/me').find((call) => call.body);
  await act(async () => {
    await answer(save!, ok({ ...guardian, nickname: '저장한 값' }));
    await saved;
  });
  await act(async () => {
    await answer(lateMe, ok({ ...guardian, nickname: '이전 조회' }));
    await settle();
  });

  expect(session.guardian?.nickname).toBe('저장한 값');
});

test('갱신이 통신 실패로 끝난 조회는 Query가 자동으로 다시 시도하지 않는다', async () => {
  const auth = signedIn();
  // 앱과 같은 재시도 규칙을 쓴다. 기다림만 없앤다.
  const client = createQueryClient({ retryDelay: 0 });
  const failed = client
    .fetchQuery({
      queryKey: ['fixture'],
      queryFn: async () => dataOrThrow(await getMe(auth)),
    })
    .catch((e: unknown) => e);
  await settle();
  await answer(pending('/api/guardians/me')[0], expired());

  await answer(callsTo('/api/auth/refresh')[0], 'network-error');

  const error = await failed;
  expect(error).toBeInstanceOf(RequestError);
  expect((error as RequestError).refreshFailed).toBe(true);
  await settle();
  expect(callsTo('/api/guardians/me')).toHaveLength(1);
  expect(callsTo('/api/auth/refresh')).toHaveLength(1);
  // 캐시 정리 타이머가 Jest 종료를 막지 않게 한다.
  client.clear();
});
