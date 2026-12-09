import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { components } from '../../src/api/openapi';
import { createAuthSession } from '../../src/auth/authSession';
import { SessionProvider, useSession } from '../../src/auth/SessionProvider';

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'when-unlocked-this-device-only',
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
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
  respond: (response: Response) => Promise<void>;
};
let calls: Call[];
function holdFetch() {
  calls = [];
  jest.spyOn(globalThis, 'fetch').mockImplementation(
    (url, init) =>
      new Promise<Response>((resolve) => {
        calls.push({
          path: String(url).replace('http://localhost', ''),
          authorization: new Headers(init?.headers).get('Authorization'),
          respond: async (response) => {
            resolve(response);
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
async function answer(call: Call, response: Response) {
  answered.add(call);
  await call.respond(response);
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
    expect(auth.getSession()).toBeNull();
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
  expect(auth.getSession()).toBeNull();
});

test('refresh 요청이 AUTH_TOKEN_EXPIRED를 받아도 갱신하지 않는다', async () => {
  const auth = createAuthSession();
  const result = auth.refresh('fixture-stored');
  await settle();
  await answer(callsTo('/api/auth/refresh')[0], expired());

  expect((await result).kind).toBe('http-error');
  expect(calls).toHaveLength(1);
});

// 로그인·로그아웃은 SessionProvider가 보내므로 화면 없이 Provider 값만 관찰한다.
let session: ReturnType<typeof useSession>;
function Probe() {
  const value = useSession();
  useEffect(() => {
    session = value;
  });
  return null;
}
let screen: ReactTestRenderer;
async function startApp() {
  await act(async () => {
    screen = create(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
  });
}
afterEach(() => {
  act(() => screen?.unmount());
});
const credentials = { email: 'mate@example.com', password: 'fixture-pass' };

test('로그인이 AUTH_TOKEN_EXPIRED를 받아도 갱신하지 않는다', async () => {
  await startApp();
  const login = session.login(credentials, new AbortController().signal);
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
  const login = session.login(credentials, new AbortController().signal);
  await settle();
  await act(() =>
    answer(callsTo('/api/auth/login')[0], ok({ ...tokens(1), guardian })),
  );
  await act(async () => {
    await login;
  });
  expect(session.guardian?.nickname).toBe('보리네');

  await act(async () => {
    expect(await session.logout()).toBe(true);
  });
  await answer(callsTo('/api/auth/logout')[0], expired());

  expect(calls.map((call) => call.path)).toEqual([
    '/api/auth/login',
    '/api/auth/logout',
  ]);
  expect(session.guardian).toBeNull();
});

async function signInApp() {
  await startApp();
  const login = session.login(credentials, new AbortController().signal);
  await settle();
  await act(() =>
    answer(callsTo('/api/auth/login')[0], ok({ ...tokens(1), guardian })),
  );
  await act(async () => {
    await login;
  });
}

test('내 정보 조회가 만료되면 갱신한 토큰으로 다시 조회해 화면 값을 바꾼다', async () => {
  await signInApp();
  let loaded!: Promise<boolean>;
  act(() => {
    loaded = session.loadGuardian(new AbortController().signal);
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
      loaded = session.loadGuardian(new AbortController().signal);
    });
    await settle();
    await act(() => answer(pending('/api/guardians/me')[0], expired()));
    await act(() =>
      answer(callsTo('/api/auth/refresh')[0], problem(status, code)),
    );

    await act(async () => {
      expect(await loaded).toBe(false);
    });
    expect(session.guardian).toBeNull();
    expect(session.sessionNotice).toBe(message);
  },
);

test('보호 요청이 AUTH_TOKEN_INVALID로 세션을 끝내면 로그인 안내를 남기고 확인하면 지운다', async () => {
  await signInApp();
  act(() => {
    void session.loadGuardian(new AbortController().signal);
  });
  await settle();
  await act(() =>
    answer(pending('/api/guardians/me')[0], problem(401, 'AUTH_TOKEN_INVALID')),
  );

  expect(session.guardian).toBeNull();
  expect(session.sessionNotice).toBe(
    '세션이 종료됐어요. 다시 로그인해 주세요.',
  );
  act(() => session.clearSessionNotice());
  expect(session.sessionNotice).toBeUndefined();
});

test('직접 로그아웃하면 로그인 안내를 남기지 않는다', async () => {
  await signInApp();
  await act(async () => {
    expect(await session.logout()).toBe(true);
  });

  expect(session.guardian).toBeNull();
  expect(session.sessionNotice).toBeUndefined();
});
