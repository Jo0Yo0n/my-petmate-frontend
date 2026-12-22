import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { useStore } from 'zustand';
import { isSession, type Session } from '@/api/auth';
import { apiRequest } from '@/api/client';
import { guardianKeys, isGuardian, type Guardian } from '@/api/guardians';
import type { components } from '@/api/openapi';
import {
  createAuthSession,
  problemKey,
  type AuthSession,
  type SessionState,
  type WithdrawOutcome,
} from './authSession';
import { STORE_FAILED_NOTICE, sessionNoticeOf } from './notices';
import { deleteRefreshToken, writeRefreshToken } from './tokenStore';
import { failureOf, useRestore, type RestoreFailure } from './useRestore';

export { FAREWELL_NOTICE } from './notices';
export type { RestoreFailure } from './useRestore';

type LoginRequest = components['schemas']['LoginRequest'];
type SignupRequest = components['schemas']['SignupRequest'];
type GuardianUpdateRequest = components['schemas']['GuardianUpdateRequest'];
type FieldError = components['schemas']['FieldError'];

// 'done'은 화면이 더 안내할 것이 없다는 뜻이다. 로그인됐거나 화면을 이미 떠났다.
export type SignupOutcome =
  | { kind: 'done' }
  // 계정은 만들어졌지만 refresh token을 기기에 저장하지 못했다.
  | { kind: 'not-stored' }
  // 계정이 만들어졌는지 알 수 없다. 같은 요청을 자동으로 다시 보내지 않는다.
  | { kind: 'unclear' }
  | { kind: 'rejected'; fieldErrors: FieldError[] }
  // 고칠 입력을 알 수 없는 400. 같은 요청을 다시 보내도 실패한다.
  | { kind: 'invalid-request' }
  | { kind: 'failed' };

// 'failed'는 통신 실패·5xx·알 수 없는 400·계약과 다른 응답을 모두 담는다.
// 저장됐는지 앱이 알아내지 않는다. PATCH는 전체 교체라 같은 요청을 다시 보내도 안전하다.
export type ProfileUpdateOutcome =
  | { kind: 'saved' }
  | { kind: 'rejected'; fieldErrors: FieldError[] }
  // 개인 요청의 성별이 이미 저장된 값과 다르다. (GENDER_CHANGE_NOT_ALLOWED)
  | { kind: 'conflict' }
  | { kind: 'failed' }
  | { kind: 'session-ended' };

type Auth = {
  guardian: Guardian | null;
  restoreStatus: SessionState['restore']['status'];
  restoreFailure: RestoreFailure | undefined;
  // 복원 실패나 서버 거부로 세션이 끝난 이유. 로그인 화면이 한 번 보여 준다.
  sessionNotice: string | undefined;
  retryRestore: () => Promise<void>;
  skipRestore: () => void;
  clearSessionNotice: () => void;
  loadGuardian: (signal: AbortSignal) => Promise<boolean>;
  updateProfile: (
    request: GuardianUpdateRequest,
    signal: AbortSignal,
  ) => Promise<ProfileUpdateOutcome>;
  logout: () => Promise<boolean>;
  withdraw: () => Promise<WithdrawOutcome>;
  login: (
    credentials: LoginRequest,
    signal: AbortSignal,
  ) => Promise<string | undefined>;
  signup: (
    request: SignupRequest,
    signal: AbortSignal,
  ) => Promise<SignupOutcome>;
};

const AuthSessionContext = createContext<AuthSession | null>(null);
const SessionContext = createContext<Auth | null>(null);

const fallback = '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';

const signupConflicts = new Map<string, FieldError>([
  [
    '409 EMAIL_ALREADY_EXISTS',
    { field: 'email', reason: '이미 가입된 이메일이에요.' },
  ],
  [
    '409 NICKNAME_ALREADY_EXISTS',
    { field: 'nickname', reason: '이미 사용 중인 닉네임이에요.' },
  ],
]);

// 내 정보 수정에서 닉네임 필드에 표시하는 충돌
const profileConflicts = new Map<string, FieldError>([
  [
    '409 NICKNAME_ALREADY_EXISTS',
    { field: 'nickname', reason: '이미 사용 중인 닉네임이에요.' },
  ],
]);

async function discardRefreshToken(): Promise<boolean> {
  try {
    await deleteRefreshToken();
    return true;
  } catch {
    return false;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  // Provider마다 세션 하나를 만든다. 다시 마운트하면 새 세션으로 시작한다.
  const [auth] = useState(() =>
    createAuthSession({
      onGuardianChange: (generation, guardian) =>
        queryClient.setQueryData(guardianKeys.me(generation), guardian),
      // 끝난 세션의 개인 데이터를 남기지 않는다. 진행 중인 조회도 멈춘다.
      onSessionEnd: () => {
        void queryClient.cancelQueries();
        queryClient.clear();
      },
    }),
  );
  const { retryRestore, skipRestore } = useRestore(auth);

  const restore = useStore(auth.store, (s) => s.restore);
  const endedBy = useStore(auth.store, (s) => s.endedBy);
  const generation = useStore(auth.store, (s) => s.generation);
  const isAuthenticated = useStore(auth.store, (s) => s.tokens !== null);
  // 캐시의 보호자를 읽는다. 조회는 하지 않는다. (skipToken)
  // 구독자가 있어야 캐시가 gcTime 뒤에 지워지지 않는다.
  const { data: cachedGuardian } = useQuery<Guardian>({
    queryKey: guardianKeys.me(generation),
    queryFn: skipToken,
  });

  const clearSessionNotice = useCallback(() => {
    const { restore: state } = auth.store.getState();
    if (state.status === 'done' && state.message) {
      auth.store.setState({ restore: { status: 'done' } });
    }
    auth.clearEndedBy();
  }, [auth]);

  // 로그인·가입 응답의 토큰을 저장하고 세션을 시작한다. 저장에 실패하면 false다.
  async function keepSession(session: Session, signal: AbortSignal) {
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

    // 삭제에 실패하면 로그인을 완료해 기기에 남은 토큰과 메모리 세션을 맞춘다.
    // 사용자가 모르는 저장 세션을 남기지 않기 위해서다.
    if (signal.aborted && (await discardRefreshToken())) return true;
    auth.start(session);
    return true;
  }

  async function signup(
    request: SignupRequest,
    signal: AbortSignal,
  ): Promise<SignupOutcome> {
    const result = await apiRequest('/api/auth/signup', {
      method: 'POST',
      json: request,
      signal,
    });
    if (signal.aborted) return { kind: 'done' };
    if (result.kind === 'success' && isSession(result.data)) {
      return (await keepSession(result.data, signal))
        ? { kind: 'done' }
        : { kind: 'not-stored' };
    }
    if (result.kind !== 'http-error') return { kind: 'unclear' };
    const conflict = signupConflicts.get(problemKey(result) ?? '');
    if (conflict) return { kind: 'rejected', fieldErrors: [conflict] };
    const { error } = result;
    if (error.status !== 400) return { kind: 'failed' };
    return error.kind === 'problem' && error.fieldErrors?.length
      ? { kind: 'rejected', fieldErrors: error.fieldErrors }
      : { kind: 'invalid-request' };
  }

  async function login(credentials: LoginRequest, signal: AbortSignal) {
    const result = await apiRequest('/api/auth/login', {
      method: 'POST',
      json: credentials,
      signal,
    });
    if (signal.aborted) return;
    if (result.kind === 'success' && isSession(result.data)) {
      return (await keepSession(result.data, signal))
        ? undefined
        : STORE_FAILED_NOTICE;
    }
    if (result.kind === 'network-error')
      return '서버에 연결하지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.';
    if (result.kind === 'http-error' && result.error.kind === 'problem') {
      const { status, code } = result.error;
      if (status === 401 && code === 'AUTH_INVALID_CREDENTIALS')
        return '이메일 또는 비밀번호를 확인해 주세요.';
      if (status === 403 && code === 'ACCOUNT_RESTRICTED')
        return '이용이 제한된 계정이에요.';
      if (status === 403 && code === 'ACCOUNT_WITHDRAWN')
        return '탈퇴한 계정이에요.';
    }
    return fallback;
  }

  const loadGuardian = useCallback(
    async (signal: AbortSignal) => {
      const generation = auth.store.getState().generation;
      const result = await auth.request('/api/guardians/me', { signal });
      if (signal.aborted) return false;
      if (result.kind === 'success' && isGuardian(result.data)) {
        auth.updateGuardian(generation, result.data);
        return true;
      }
      // 서버 거부면 auth.request가 세션을 끝냈고 안내는 로그인 화면이 보여 준다.
      return false;
    },
    [auth],
  );

  const updateProfile = useCallback(
    async (
      request: GuardianUpdateRequest,
      signal: AbortSignal,
    ): Promise<ProfileUpdateOutcome> => {
      const generation = auth.store.getState().generation;
      const result = await auth.request('/api/guardians/me', {
        method: 'PATCH',
        json: request,
        signal,
      });
      if (signal.aborted || result.kind === 'session-ended') {
        return { kind: 'session-ended' };
      }
      if (result.kind === 'success' && isGuardian(result.data)) {
        auth.updateGuardian(generation, result.data);
        return { kind: 'saved' };
      }
      if (result.kind !== 'http-error' || result.error.kind !== 'problem') {
        return { kind: 'failed' };
      }
      const { status, code, fieldErrors } = result.error;
      if (status === 409 && code === 'GENDER_CHANGE_NOT_ALLOWED') {
        return { kind: 'conflict' };
      }
      const nickname = profileConflicts.get(`${status} ${code}`);
      if (nickname) return { kind: 'rejected', fieldErrors: [nickname] };
      if (status === 400 && fieldErrors?.length) {
        return { kind: 'rejected', fieldErrors };
      }
      // 세션을 끝내는 거부(401·계정 상태 403)는 auth.request가 이미 세션을 끝냈다.
      return auth.store.getState().generation === generation
        ? { kind: 'failed' }
        : { kind: 'session-ended' };
    },
    [auth],
  );

  // 기기 로그아웃 완료 여부를 반환한다. 서버 폐기 결과는 반영하지 않는다.
  function logout() {
    return auth.logout();
  }

  const withdraw = useCallback(() => auth.withdraw(), [auth]);

  return (
    <AuthSessionContext.Provider value={auth}>
      <SessionContext.Provider
        value={{
          guardian: isAuthenticated ? (cachedGuardian ?? null) : null,
          restoreStatus: restore.status,
          restoreFailure:
            restore.status === 'retryNeeded'
              ? failureOf[restore.resumeAt.step]
              : undefined,
          sessionNotice: sessionNoticeOf({ restore, endedBy }),
          retryRestore,
          skipRestore,
          clearSessionNotice,
          login,
          signup,
          loadGuardian,
          updateProfile,
          logout,
          withdraw,
        }}
      >
        {children}
      </SessionContext.Provider>
    </AuthSessionContext.Provider>
  );
}

/** 현재 Provider의 세션 객체. 보호 요청·로그아웃·탈퇴를 보낼 때 쓴다. */
export function useAuthSession() {
  const auth = useContext(AuthSessionContext);
  if (!auth) throw new Error('SessionProvider is required.');
  return auth;
}

/** 세션 상태에서 필요한 값만 구독한다. 예: useSessionStore((s) => s.tokens !== null) */
export function useSessionStore<T>(selector: (state: SessionState) => T): T {
  return useStore(useAuthSession().store, selector);
}

export function useSession() {
  const auth = useContext(SessionContext);
  if (!auth) throw new Error('SessionProvider is required.');
  return auth;
}
