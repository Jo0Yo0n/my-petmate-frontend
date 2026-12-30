import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as SecureStore from 'expo-secure-store';
import { StrictMode, useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { Guardian } from '@/api/guardians';
import { useGuardianQuery } from '@/features/guardian/useGuardianQuery';
import { useSession } from '@/session/SessionProvider';
import { TestSessionProvider } from '../TestProviders';

jest.mock('expo-router', () => ({ useIsFocused: () => true }));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'when-unlocked-this-device-only',
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const guardian = {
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

const ok = (body: unknown) => async () => new Response(JSON.stringify(body));
const offline = async (): Promise<Response> => {
  throw new Error('offline');
};
const serverError = async () => new Response(null, { status: 503 });
function problem(status: number, code: string) {
  return async () => {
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
  };
}

// fetch 메서드 mocking
// 넘긴 응답을 순서대로 한 번씩 돌려주고, 다 쓴 뒤의 요청은 통신 실패가 된다.
// 호출 횟수와 URL은 각 테스트의 expect로 확인한다.
function mockFetch(...responses: (() => Promise<Response>)[]) {
  const spy = jest.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    throw new Error('unexpected request');
  });
  responses.forEach((respond) => spy.mockImplementationOnce(respond));
  return spy;
}

// 화면과 분리해 SessionProvider가 내보내는 값만 관찰한다.
let auth: { guardian: Guardian | null; restoreStatus: string };
function Probe() {
  const { data } = useGuardianQuery();
  const restoreStatus = useSession((s) => s.restore.status);
  useEffect(() => {
    auth = { guardian: data ?? null, restoreStatus };
  });
  return null;
}

let screen: ReactTestRenderer;
async function startApp({ strict = false } = {}) {
  const tree = (
    <TestSessionProvider>
      <Probe />
    </TestSessionProvider>
  );
  await act(async () => {
    screen = create(strict ? <StrictMode>{tree}</StrictMode> : tree);
  });
}

const requests = (spy: ReturnType<typeof mockFetch>) =>
  spy.mock.calls.map(([url]) => String(url).replace('http://localhost', ''));
const sentRefreshToken = (spy: ReturnType<typeof mockFetch>, call: number) =>
  JSON.parse(String(spy.mock.calls[call][1]?.body)).refreshToken;
const sentAuthorization = (spy: ReturnType<typeof mockFetch>, call: number) =>
  new Headers(spy.mock.calls[call][1]?.headers).get('Authorization');

const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
beforeEach(() => {
  process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost';
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue('fixture-stored');
  jest.mocked(SecureStore.setItemAsync).mockResolvedValue();
  jest.mocked(SecureStore.deleteItemAsync).mockResolvedValue();
});
afterEach(() => {
  act(() => screen?.unmount());
  jest.resetAllMocks();
  jest.restoreAllMocks();
  if (baseUrl === undefined) delete process.env.EXPO_PUBLIC_API_BASE_URL;
  else process.env.EXPO_PUBLIC_API_BASE_URL = baseUrl;
});

test('새 refresh token 저장이 끝난 뒤 내 정보를 조회해 인증을 복원한다', async () => {
  let finishSave!: () => void;
  jest.mocked(SecureStore.setItemAsync).mockReturnValue(
    new Promise<void>((done) => {
      finishSave = done;
    }),
  );
  const fetchMock = mockFetch(ok(tokens(1)), ok(guardian));
  await startApp();

  expect(auth.restoreStatus).toBe('restoring');
  expect(requests(fetchMock)).toEqual(['/api/auth/refresh']);
  expect(sentRefreshToken(fetchMock, 0)).toBe('fixture-stored');
  expect(jest.mocked(SecureStore.setItemAsync).mock.calls[0][1]).toBe(
    'fixture-refresh-1',
  );

  await act(async () => finishSave());
  expect(requests(fetchMock)).toEqual([
    '/api/auth/refresh',
    '/api/guardians/me',
  ]);
  expect(sentAuthorization(fetchMock, 1)).toBe('Bearer fixture-access-1');
  expect(auth.restoreStatus).toBe('done');
  expect(auth.guardian?.nickname).toBe('보리네');
});

test('저장 값이 없으면 요청 없이 비로그인으로 끝낸다', async () => {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
  const fetchMock = mockFetch();
  await startApp();

  expect(SecureStore.getItemAsync).toHaveBeenCalledTimes(1);
  expect(auth.restoreStatus).toBe('done');
  expect(auth.guardian).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});

test('저장 값 읽기에 실패하면 삭제나 요청 없이 재시도 상태로 둔다', async () => {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockRejectedValue(new Error('keychain unavailable'));
  const fetchMock = mockFetch();
  await startApp();

  expect(SecureStore.getItemAsync).toHaveBeenCalledTimes(1);
  expect(auth.restoreStatus).toBe('retryNeeded');
  expect(auth.guardian).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
});

const refreshRejected: [number, string][] = [
  [401, 'AUTH_REFRESH_INVALID'],
  [403, 'ACCOUNT_RESTRICTED'],
  [403, 'ACCOUNT_WITHDRAWN'],
];
test.each(refreshRejected)(
  'refresh가 %i %s이면 저장 값을 삭제하고 비로그인으로 끝낸다',
  async (status, code) => {
    const fetchMock = mockFetch(problem(status, code));
    await startApp();

    expect(auth.restoreStatus).toBe('done');
    expect(auth.guardian).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  },
);

test.each([
  ['통신 실패', offline],
  ['503', serverError],
  ['부실한 성공 응답', ok({ accessToken: 'fixture-access-1' })],
  ['깨진 JSON 성공 응답', async () => new Response('not json')],
  ['빈 성공 응답', async () => new Response('')],
  ['403 FORBIDDEN', problem(403, 'FORBIDDEN')],
  ['500 INTERNAL_SERVER_ERROR', problem(500, 'INTERNAL_SERVER_ERROR')],
])(
  'refresh 응답이 %s이면 저장 값을 지우지 않고 자동 반복 없이 재시도 상태로 둔다',
  async (_, respond) => {
    const fetchMock = mockFetch(respond);
    await startApp();

    expect(auth.restoreStatus).toBe('retryNeeded');
    expect(auth.guardian).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  },
);

test('새 refresh token 저장에 실패하면 내 정보를 조회하지 않고 재시도 상태로 둔다', async () => {
  jest
    .mocked(SecureStore.setItemAsync)
    .mockRejectedValue(new Error('keychain unavailable'));
  const fetchMock = mockFetch(ok(tokens(1)));
  await startApp();

  expect(auth.restoreStatus).toBe('retryNeeded');
  expect(auth.guardian).toBeNull();
  expect(requests(fetchMock)).toEqual(['/api/auth/refresh']);
});

test.each([
  ['통신 실패', offline],
  ['503', serverError],
  ['잘못된 성공 응답', ok({})],
  ['403 FORBIDDEN', problem(403, 'FORBIDDEN')],
  ['500 INTERNAL_SERVER_ERROR', problem(500, 'INTERNAL_SERVER_ERROR')],
])(
  '내 정보 조회가 %s이면 저장 값을 유지하고 사용자 정보 없이 재시도 상태로 둔다',
  async (_, respond) => {
    const fetchMock = mockFetch(ok(tokens(1)), respond);
    await startApp();

    expect(auth.restoreStatus).toBe('retryNeeded');
    expect(auth.guardian).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  },
);

const meRejected: [number, string][] = [
  [401, 'AUTH_TOKEN_INVALID'],
  [403, 'ACCOUNT_RESTRICTED'],
  [403, 'ACCOUNT_WITHDRAWN'],
];
test.each(meRejected)(
  '내 정보 조회가 %i %s이면 저장 값을 삭제하고 비로그인으로 끝낸다',
  async (status, code) => {
    const fetchMock = mockFetch(ok(tokens(1)), problem(status, code));
    await startApp();

    expect(auth.restoreStatus).toBe('done');
    expect(auth.guardian).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  },
);

test('내 정보 조회가 만료이면 최신 refresh token으로 한 번 갱신해 복원한다', async () => {
  const fetchMock = mockFetch(
    ok(tokens(1)),
    problem(401, 'AUTH_TOKEN_EXPIRED'),
    ok(tokens(2)),
    ok(guardian),
  );
  await startApp();

  expect(requests(fetchMock)).toEqual([
    '/api/auth/refresh',
    '/api/guardians/me',
    '/api/auth/refresh',
    '/api/guardians/me',
  ]);
  expect(sentRefreshToken(fetchMock, 2)).toBe('fixture-refresh-1');
  expect(sentAuthorization(fetchMock, 3)).toBe('Bearer fixture-access-2');
  expect(auth.guardian?.nickname).toBe('보리네');
});

test('서버가 계속 만료를 응답해도 갱신은 한 번만 한다', async () => {
  const fetchMock = mockFetch(
    ok(tokens(1)),
    problem(401, 'AUTH_TOKEN_EXPIRED'),
    ok(tokens(2)),
    problem(401, 'AUTH_TOKEN_EXPIRED'),
  );
  await startApp();

  expect(auth.restoreStatus).toBe('retryNeeded');
  expect(auth.guardian).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(4);
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
});

test('서버가 거부한 토큰의 삭제에 실패해도 복원이 끝나고 비로그인으로 이동한다', async () => {
  jest
    .mocked(SecureStore.deleteItemAsync)
    .mockRejectedValue(new Error('keychain unavailable'));
  const fetchMock = mockFetch(problem(401, 'AUTH_REFRESH_INVALID'));
  await startApp();

  expect(auth.restoreStatus).toBe('done');
  expect(auth.guardian).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('effect가 다시 실행돼도 진행 중인 복원 하나만 수행한다', async () => {
  const fetchMock = mockFetch(ok(tokens(1)), ok(guardian));
  await startApp({ strict: true });

  expect(SecureStore.getItemAsync).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(auth.guardian?.nickname).toBe('보리네');
});
