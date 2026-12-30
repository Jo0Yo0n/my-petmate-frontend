import { createStore } from 'zustand/vanilla';
import { isTokens, type Session, type Tokens } from '@/api/auth';
import { apiRequest, type ApiResult } from '@/api/client';
import type { Guardian } from '@/api/guardians';
import { RequestError } from '@/api/requestError';
import type { SessionNotice } from './notices';
import { deleteRefreshToken, writeRefreshToken } from './tokenStore';

export type { Session, Tokens } from '@/api/auth';

// 'session-ended'는 요청 도중 세션이 끝나 결과를 버렸다는 뜻이다.
// refreshFailed는 토큰 갱신이 실패해 원 요청을 다시 보내지 못했다는 표시다.
export type AuthorizedResult = (ApiResult | { kind: 'session-ended' }) & {
  refreshFailed?: true;
};

type RequestOptions = Omit<
  NonNullable<Parameters<typeof apiRequest>[1]>,
  'headers'
> & { headers?: HeadersInit };

// 갱신에 실패하면 원 요청이 대신 받을 결과를 담는다. (ok: false)
type Renewal = { ok: true } | { ok: false; result: AuthorizedResult };

const ENDED: Renewal = { ok: false, result: { kind: 'session-ended' } };

/** 오류 계약의 status와 code를 묶어 "401 AUTH_TOKEN_EXPIRED" 형태로 만든다. */
export function problemKey(result: AuthorizedResult): string | undefined {
  return result.kind === 'http-error' && result.error.kind === 'problem'
    ? `${result.error.status} ${result.error.code}`
    : undefined;
}

/**
 * 쿼리 함수용. 성공 응답의 본문을 돌려주고, 실패면 RequestError를 던진다.
 * Query의 재시도 판단이 이 오류를 본다.
 */
export function dataOrThrow(result: AuthorizedResult): unknown {
  if (result.kind === 'success') return result.data;
  // Query는 undefined 결과를 실패로 보므로 빈 응답은 null로 돌려준다.
  if (result.kind === 'empty') return null;
  const status = result.kind === 'http-error' ? result.error.status : undefined;
  throw new RequestError(result.kind, status, result.refreshFailed === true);
}

const EXPIRED = '401 AUTH_TOKEN_EXPIRED';

export const REFRESH_STORE_FAILED = 'REFRESH_STORE_FAILED';
// 사용자가 직접 탈퇴해 세션이 끝났다. 거부 응답이 아니라 endedBy에 남기는 사유다.
export const WITHDRAWN_BY_USER = 'WITHDRAWN_BY_USER';

// 'unclear'는 통신 실패·5xx·계약과 다른 응답이다. 탈퇴 여부를 단정하지 않는다.
// 'cleanup-failed'는 서버는 탈퇴를 끝냈지만 기기의 토큰을 지우지 못했다는 뜻이다.
export type WithdrawOutcome =
  'done' | 'cleanup-failed' | 'unclear' | 'session-ended';

// 시작 복원의 진행 상태. 'done'은 복원이 끝났다는 뜻이고 인증 여부는 tokens로 판단한다.
export type RestoreStep =
  | { step: 'read' }
  | { step: 'refresh'; staleRefreshToken: string }
  | { step: 'save'; tokens: Tokens }
  | { step: 'me'; tokens: Tokens };
export type RestoreState =
  | { status: 'restoring' }
  | { status: 'retryNeeded'; resumeAt: RestoreStep }
  | { status: 'done'; notice?: SessionNotice };

/** 세션 저장소의 상태. 기기에 저장하지 않는다. 보호자 정보는 Query 캐시가 가진다. */
export type SessionState = {
  tokens: Tokens | null;
  // 로그인·복원 성공·세션 종료 때 올린다. 시작할 때와 값이 다르면 비동기 결과를 버린다.
  generation: number;
  // 서버 거부("401 AUTH_TOKEN_INVALID" 등)나 REFRESH_STORE_FAILED로 세션이 끝난 원인
  endedBy: string | undefined;
  restore: RestoreState;
};

type SessionCallbacks = {
  // 현재 세대의 보호자 정보가 정해졌다. Provider가 Query 캐시에 넣는다.
  onGuardianChange?: (generation: number, guardian: Guardian) => void;
  // 세션이 끝났다. Provider가 Query 캐시를 비운다.
  onSessionEnd?: () => void;
};

// 이 응답을 받으면 갱신 없이 세션을 끝낸다.
const sessionRejections = new Set([
  '401 AUTH_TOKEN_INVALID',
  '401 AUTH_REFRESH_INVALID',
  '403 ACCOUNT_RESTRICTED',
  '403 ACCOUNT_WITHDRAWN',
]);

/**
 * 한 앱 실행의 세션을 소유한다. 토큰·진행 중 갱신·세션 세대 번호를 React 밖에 두고
 * 화면은 store를 selector로 구독한다. QueryClient는 모르고 콜백으로만 알린다.
 */
export function createAuthSession({
  onGuardianChange,
  onSessionEnd,
}: SessionCallbacks = {}) {
  const store = createStore<SessionState>()(() => ({
    tokens: null,
    generation: 0,
    endedBy: undefined,
    restore: { status: 'restoring' },
  }));
  const current = () => store.getState().tokens;
  const generationNow = () => store.getState().generation;

  let refreshing: { refreshToken: string; promise: Promise<ApiResult> } | null =
    null;
  let renewing: { generation: number; promise: Promise<Renewal> } | null = null;
  // 로그아웃 진행 중이면 true. 새 보호 요청과 새 갱신을 막는다.
  let closing = false;
  // 로그아웃이 진행 중이면 그 Promise. 중복 호출은 같은 결과를 받는다.
  let loggingOut: Promise<boolean> | null = null;
  // 탈퇴 요청이 진행 중이면 그 Promise. 중복 호출은 같은 결과를 받는다.
  let withdrawing: Promise<WithdrawOutcome> | null = null;
  // 서버가 탈퇴를 끝냈지만 기기 정리가 남은 세션의 세대. 없으면 정리할 것이 없다.
  let withdrawnGeneration: number | null = null;

  function clearEndedBy() {
    if (store.getState().endedBy === undefined) return;
    store.setState({ endedBy: undefined });
  }

  /** 세션이 끝난 이유를 알린 뒤 부른다. 복원 실패 안내와 종료 사유를 지운다. */
  function clearNotice() {
    const { restore } = store.getState();
    if (restore.status === 'done' && restore.notice) {
      store.setState({ restore: { status: 'done' } });
    }
    clearEndedBy();
  }

  /**
   * 세션을 시작한다. 보호자를 캐시에 먼저 넣고 세션을 알린다.
   * 반대 순서면 "로그인됐는데 보호자 없음"인 화면이 한 번 그려진다.
   */
  function start({ accessToken, refreshToken, guardian }: Session) {
    const generation = generationNow() + 1;
    onGuardianChange?.(generation, guardian);
    store.setState({
      tokens: { accessToken, refreshToken },
      generation,
      endedBy: undefined,
    });
  }

  /**
   * 로그인·가입 응답의 refresh token을 기기에 저장하고 세션을 시작한다.
   * 저장에 실패하면 세션을 시작하지 않고 false를 반환한다.
   * 화면을 떠나도 끝까지 진행한다. 성공하면 사용자는 보호 화면에서 로그인 상태를 본다.
   */
  async function keepSession(session: Session): Promise<boolean> {
    try {
      await writeRefreshToken(session.refreshToken);
    } catch {
      // 기기에 저장하지 못한 토큰이 서버에 남지 않게 폐기를 요청한다.
      // 결과는 기다리지 않는다. 실패하면 서버 만료까지 남는다.
      apiRequest('/api/auth/logout', {
        method: 'POST',
        json: { refreshToken: session.refreshToken },
      }).catch(() => {});
      return false;
    }
    start(session);
    return true;
  }

  /**
   * 시작한 세대가 아직 현재 세대일 때만 세션을 끝내고 true를 반환한다.
   * reason은 종료 사유이며 사용자가 직접 로그아웃하면 없다.
   */
  function end(expected: number, reason?: string) {
    if (expected !== generationNow()) return false;
    store.setState({
      tokens: null,
      generation: expected + 1,
      endedBy: reason,
    });
    onSessionEnd?.();
    return true;
  }

  async function endAndDiscard(expected: number, reason: string) {
    if (!end(expected, reason)) return;
    try {
      await deleteRefreshToken();
    } catch {
      // 이미 끝낸 세션이라 더 이상의 동작 없음
    }
  }

  function updateGuardian(expected: number, guardian: Guardian) {
    if (expected !== generationNow() || !current()) return;
    onGuardianChange?.(expected, guardian);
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
    const before = current();
    if (expected !== generationNow() || !before) return ENDED;

    const result = await refresh(before.refreshToken);
    if (expected !== generationNow() || !current()) return ENDED;
    if (result.kind !== 'success' || !isTokens(result.data)) {
      // /refresh 요청의 통신 실패·5xx는 자동으로 반복하지 않는다. 응답 유실이었다면 사용자가 다시 시도할 때
      // 이전 refresh가 AUTH_REFRESH_INVALID로 거부되어 여기서 세션이 끝난다.
      await endsSessionIfRejected(expected, result);

      // 2xx지만 토큰 쌍이 아닌 경우
      const unusable = result.kind === 'success' || result.kind === 'empty';
      return {
        ok: false,
        result: unusable ? { kind: 'invalid-json' } : result,
      };
    }

    const { accessToken, refreshToken } = result.data;
    try {
      await writeRefreshToken(refreshToken);
    } catch {
      // 서버는 이미 회전했으므로 기기의 이전 refresh로는 재시작 때 복원할 수 없다.
      // 저장은 다시 시도하지 않는다. Keychain 실패는 기기 문제일 가능성이 높아서다.
      await endAndDiscard(expected, REFRESH_STORE_FAILED);
      return ENDED;
    }
    if (expected !== generationNow() || !current()) {
      // 저장하는 동안 다른 요청의 거부로 세션이 끝났다면 그 삭제가 저장보다 먼저 끝났을 수 있다.
      // 방금 쓴 refresh가 재시작 때 끝난 세션을 복원하지 않도록 한 번 더 지운다.
      try {
        await deleteRefreshToken();
      } catch {
        // 이미 끝난 세션이라 더 이상의 동작 없음
      }
      return ENDED;
    }
    store.setState({ tokens: { accessToken, refreshToken } });
    return { ok: true };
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
    const expected = generationNow();
    const sentToken = current()?.accessToken;
    if (!sentToken || closing) return { kind: 'session-ended' };

    const firstTry = await send(path, options, sentToken);
    if (expected !== generationNow()) return { kind: 'session-ended' };
    if (problemKey(firstTry) !== EXPIRED) {
      await endsSessionIfRejected(expected, firstTry);
      return firstTry;
    }
    if (closing) return { kind: 'session-ended' };

    // 이미 다른 요청이 갱신했으면 새 회전 없이 현재 토큰으로 재시도한다.
    if (current()?.accessToken === sentToken) {
      const renewal = await renewToken(expected);
      if (!renewal.ok) {
        return renewal.result.kind === 'session-ended'
          ? renewal.result
          : { ...renewal.result, refreshFailed: true };
      }
    }
    const currentToken = current()?.accessToken;
    if (expected !== generationNow() || !currentToken) {
      return { kind: 'session-ended' };
    }

    const retried = await send(path, options, currentToken);
    if (expected !== generationNow()) return { kind: 'session-ended' };
    await endsSessionIfRejected(expected, retried);
    return retried;
  }

  // 세션을 끝내는 거부 4종이면 세션을 끝내고 기기 토큰을 지운다.
  async function endsSessionIfRejected(expected: number, result: ApiResult) {
    const key = problemKey(result);
    if (key && sessionRejections.has(key)) await endAndDiscard(expected, key);
  }

  /**
   * 로그아웃한다. 기기 토큰을 지웠으면 true, 지우지 못해 세션을 유지하면 false다.
   * 진행 중인 갱신의 응답과 새 refresh 저장을 기다린 뒤 최신 refresh로 서버 폐기를 보낸다.
   * 진행 중이면 같은 요청을 함께 쓴다. 서버 폐기를 두 번 보내지 않는다.
   */
  function logout(): Promise<boolean> {
    if (loggingOut) return loggingOut;
    const promise = runLogout().finally(() => {
      if (loggingOut === promise) loggingOut = null;
    });
    loggingOut = promise;
    return promise;
  }

  async function runLogout(): Promise<boolean> {
    closing = true;
    try {
      const started = generationNow();
      if (renewing) await renewing.promise.catch(() => {});
      if (started !== generationNow()) {
        clearEndedBy();
        return true;
      }

      const refreshToken = current()?.refreshToken;
      if (refreshToken) {
        apiRequest('/api/auth/logout', {
          method: 'POST',
          json: { refreshToken },
        }).catch(() => {});
      }
      try {
        await deleteRefreshToken();
      } catch {
        // 토큰이 기기에 남아 재시작 때 복원되므로 세션을 유지한다.
        return false;
      }
      end(started);
      return true;
    } finally {
      closing = false;
    }
  }

  // 서버가 탈퇴를 끝낸 현재 세션의 기기 refresh token을 지우고 세션을 끝낸다.
  // 지우지 못하면 세션을 유지하고 'cleanup-failed'로 돌려보내 withdraw()를 다시 부르게 한다.
  async function finishWithdrawal(expected: number): Promise<WithdrawOutcome> {
    try {
      await deleteRefreshToken();
    } catch {
      return 'cleanup-failed';
    }
    withdrawnGeneration = null;
    end(expected, WITHDRAWN_BY_USER);
    return 'done';
  }

  async function runWithdrawal(): Promise<WithdrawOutcome> {
    // 서버 탈퇴는 끝났고 기기 정리만 남은 재시도다. 탈퇴 요청은 다시 보내지 않는다.
    // 그사이 세션이 바뀌었다면 남은 정리는 의미가 없으므로 버리고 새로 시작한다.
    if (withdrawnGeneration === generationNow()) {
      return finishWithdrawal(withdrawnGeneration);
    }
    withdrawnGeneration = null;

    const started = generationNow();
    const result = await request('/api/guardians/me/withdraw', {
      method: 'POST',
    });
    // 거부로 세션이 끝났다면 안내는 endedBy에 남아 있다.
    if (result.kind === 'session-ended' || started !== generationNow()) {
      return 'session-ended';
    }
    if (result.kind !== 'empty') return 'unclear';
    withdrawnGeneration = started;
    return finishWithdrawal(started);
  }

  /**
   * 탈퇴한다. POST /api/guardians/me/withdraw를 body 없이 보내고 성공하면 기기를 정리한다.
   * 'cleanup-failed' 뒤에 다시 부르면 기기 정리만 다시 한다. 진행 중이면 같은 요청을 함께 쓴다.
   */
  function withdraw(): Promise<WithdrawOutcome> {
    if (withdrawing) return withdrawing;
    const promise = runWithdrawal().finally(() => {
      if (withdrawing === promise) withdrawing = null;
    });
    withdrawing = promise;
    return promise;
  }

  return {
    store,
    clearNotice,
    start,
    keepSession,
    end,
    updateGuardian,
    refresh,
    request,
    logout,
    withdraw,
  };
}

export type AuthSession = ReturnType<typeof createAuthSession>;
