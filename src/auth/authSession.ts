import { apiRequest, type ApiResult } from '../api/client';
import type { components } from '../api/openapi';
import { writeRefreshToken } from './tokenStore';

type Guardian = components['schemas']['Guardian'];
export type Tokens = Pick<
  components['schemas']['TokenResponse'],
  'accessToken' | 'refreshToken'
>;
export type Session = Tokens & { guardian: Guardian };

// 'session-ended'는 요청 도중 세션이 끝나 결과를 버렸다는 뜻이다.
export type AuthorizedResult = ApiResult | { kind: 'session-ended' };

type RequestOptions = Omit<
  NonNullable<Parameters<typeof apiRequest>[1]>,
  'headers'
> & { headers?: HeadersInit };

// unavailable: 갱신하지 못했지만 세션은 유지한다. 원 요청의 만료 응답을 그대로 돌려준다.
type Renewal =
  | { kind: 'renewed' }
  | { kind: 'ended' }
  | { kind: 'rejected'; result: ApiResult }
  | { kind: 'unavailable' };

/** 오류 계약의 status와 code를 묶어 "401 AUTH_TOKEN_EXPIRED" 형태로 만든다. */
export function problemKey(result: AuthorizedResult): string | undefined {
  return result.kind === 'http-error' && result.error.kind === 'problem'
    ? `${result.error.status} ${result.error.code}`
    : undefined;
}

const EXPIRED = '401 AUTH_TOKEN_EXPIRED';

// 이 응답을 받으면 갱신 없이 세션을 끝낸다.
const sessionRejections = new Set([
  '401 AUTH_TOKEN_INVALID',
  '401 AUTH_REFRESH_INVALID',
  '403 ACCOUNT_RESTRICTED',
  '403 ACCOUNT_WITHDRAWN',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isTokens(value: unknown): value is Tokens {
  return (
    isRecord(value) &&
    typeof value.accessToken === 'string' &&
    !!value.accessToken.trim() &&
    typeof value.refreshToken === 'string' &&
    !!value.refreshToken.trim()
  );
}

/**
 * 한 앱 실행의 세션을 소유한다. 토큰·진행 중 갱신·세션 세대 번호를 React 밖에 두고
 * 화면은 subscribe/getSession/getEndedBy로 바뀐 값만 받는다.
 */
export function createAuthSession() {
  let session: Session | null = null;
  // 로그인·복원 성공·세션 종료 때 올린다. 시작할 때와 값이 다르면 비동기 결과를 버린다.
  let generation = 0;
  // 서버 거부로 세션이 끝났을 때 그 응답("401 AUTH_TOKEN_INVALID" 등). 로그인 화면 안내에 쓴다.
  let endedBy: string | undefined;
  let refreshing: { refreshToken: string; promise: Promise<ApiResult> } | null =
    null;
  let renewing: { generation: number; promise: Promise<Renewal> } | null = null;
  const listeners = new Set<() => void>();

  function publish(next: Session | null) {
    session = next;
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function getSession() {
    return session;
  }

  function getGeneration() {
    return generation;
  }

  function getEndedBy() {
    return endedBy;
  }

  function clearEndedBy() {
    if (endedBy === undefined) return;
    endedBy = undefined;
    publish(session);
  }

  function start(next: Session) {
    generation += 1;
    endedBy = undefined;
    publish(next);
  }

  /**
   * 시작한 세대가 아직 현재 세대일 때만 세션을 끝낸다.
   * reason은 세션을 끝낸 서버 응답이며 사용자가 직접 로그아웃하면 없다.
   */
  function end(expected: number, reason?: string) {
    if (expected !== generation) return;
    generation += 1;
    endedBy = reason;
    publish(null);
  }

  function updateGuardian(expected: number, guardian: Guardian) {
    if (expected !== generation || !session) return;
    publish({ ...session, guardian });
  }

  /**
   * POST /api/auth/refresh. 같은 refresh token의 요청이 진행 중이면 그 Promise를 함께 쓴다.
   * 서버는 회전된 이전 refresh의 재사용을 거부하므로 같은 값으로 두 번 보내면 안 된다.
   */
  function refresh(refreshToken: string): Promise<ApiResult> {
    if (refreshing?.refreshToken === refreshToken) return refreshing.promise;
    const promise = apiRequest('/api/auth/refresh', {
      method: 'POST',
      json: { refreshToken },
    }).finally(() => {
      if (refreshing?.promise === promise) refreshing = null;
    });
    refreshing = { refreshToken, promise };
    return promise;
  }

  // refresh → 새 refresh 저장 → 세션 반영을 한 번만 수행하고 결과를 공유한다.
  function renewToken(expected: number): Promise<Renewal> {
    if (renewing?.generation === expected) return renewing.promise;
    const promise = runRenewal(expected).finally(() => {
      if (renewing?.promise === promise) renewing = null;
    });
    renewing = { generation: expected, promise };
    return promise;
  }

  async function runRenewal(expected: number): Promise<Renewal> {
    const ended: Renewal = { kind: 'ended' };
    if (expected !== generation || !session) return ended;

    const result = await refresh(session.refreshToken);
    if (expected !== generation || !session) return ended;
    if (result.kind !== 'success' || !isTokens(result.data)) {
      const key = problemKey(result);
      if (key && sessionRejections.has(key)) {
        end(expected, key);
        return { kind: 'rejected', result };
      }
      // 통신 실패·5xx의 세부 분기는 6b에서 다룬다.
      return { kind: 'unavailable' };
    }

    const { accessToken, refreshToken } = result.data;
    try {
      await writeRefreshToken(refreshToken);
    } catch {
      // 저장 실패 시 세션 종료·재로그인 안내(D2)는 6b에서 연결한다.
      return { kind: 'unavailable' };
    }
    // 저장 중 세션이 끝난 경우의 기기 값 정리(D3)는 6c에서 다룬다.
    if (expected !== generation || !session) return ended;
    publish({ ...session, accessToken, refreshToken });
    return { kind: 'renewed' };
  }

  function send(
    path: `/api/${string}`,
    { headers, ...options }: RequestOptions,
    accessToken: string,
  ) {
    const authorized = new Headers(headers);
    authorized.set('Authorization', `Bearer ${accessToken}`);
    return apiRequest(path, { ...options, headers: authorized });
  }

  /**
   * 현재 세션의 access token으로 보호 API를 호출한다.
   * 401 AUTH_TOKEN_EXPIRED이면 갱신 후 원 요청을 한 번만 다시 보낸다.
   * 공개 인증 요청(login·signup·refresh·logout)에는 쓰지 않는다.
   */
  async function request(
    path: `/api/${string}`,
    options: RequestOptions = {},
  ): Promise<AuthorizedResult> {
    const expected = generation;
    const sentToken = session?.accessToken;
    if (!sentToken) return { kind: 'session-ended' };

    const firstTry = await send(path, options, sentToken);
    if (expected !== generation) return { kind: 'session-ended' };
    if (problemKey(firstTry) !== EXPIRED)
      return finishRequest(expected, firstTry);

    // 이미 다른 요청이 갱신했으면 새 회전 없이 현재 토큰으로 재시도한다.
    if (session?.accessToken === sentToken) {
      const renewal = await renewToken(expected);
      if (renewal.kind === 'ended') return { kind: 'session-ended' };
      if (renewal.kind === 'rejected') return renewal.result;
      if (renewal.kind === 'unavailable') return firstTry;
    }
    const currentToken = session?.accessToken;
    if (expected !== generation || !currentToken) {
      return { kind: 'session-ended' };
    }

    const retried = await send(path, options, currentToken);
    if (expected !== generation) return { kind: 'session-ended' };
    return finishRequest(expected, retried);
  }

  function finishRequest(
    expected: number,
    result: ApiResult,
  ): AuthorizedResult {
    const key = problemKey(result);
    if (key && sessionRejections.has(key)) end(expected, key);
    return result;
  }

  return {
    subscribe,
    getSession,
    getGeneration,
    getEndedBy,
    clearEndedBy,
    start,
    end,
    updateGuardian,
    refresh,
    request,
  };
}

export type AuthSession = ReturnType<typeof createAuthSession>;
