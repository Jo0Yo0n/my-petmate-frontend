import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { useStore } from 'zustand';
import { guardianKeys, isGuardian, type Guardian } from '@/api/guardians';
import type { components } from '@/api/openapi';
import {
  createAuthSession,
  type AuthSession,
  type SessionState,
  type WithdrawOutcome,
} from './authSession';
import { sessionNoticeOf } from './notices';
import { failureOf, useRestore, type RestoreFailure } from './useRestore';

export { FAREWELL_NOTICE } from './notices';
export type { RestoreFailure } from './useRestore';

type GuardianUpdateRequest = components['schemas']['GuardianUpdateRequest'];
type FieldError = components['schemas']['FieldError'];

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
  withdraw: () => Promise<WithdrawOutcome>;
};

const AuthSessionContext = createContext<AuthSession | null>(null);
const SessionContext = createContext<Auth | null>(null);

// 내 정보 수정에서 닉네임 필드에 표시하는 충돌
const profileConflicts = new Map<string, FieldError>([
  [
    '409 NICKNAME_ALREADY_EXISTS',
    { field: 'nickname', reason: '이미 사용 중인 닉네임이에요.' },
  ],
]);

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
          loadGuardian,
          updateProfile,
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
