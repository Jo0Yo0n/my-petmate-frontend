import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { guardianKeys } from '@/api/guardians';
import {
  createAuthSession,
  type AuthSession,
  type SessionState,
} from './authSession';
import { sessionNoticeOf } from './notices';
import { failureOf, useRestore } from './useRestore';

export type { RestoreFailure } from './useRestore';

type RestoreActions = ReturnType<typeof useRestore>;

const AuthSessionContext = createContext<AuthSession | null>(null);
const RestoreContext = createContext<RestoreActions | null>(null);

/**
 * 앱 실행 하나의 세션을 만들고 하위 화면에 넘긴다.
 * 세션 코드는 QueryClient를 모르므로 여기서 보호자 캐시와 잇는다.
 */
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
  const restoreActions = useRestore(auth);

  return (
    <AuthSessionContext.Provider value={auth}>
      <RestoreContext.Provider value={restoreActions}>
        {children}
      </RestoreContext.Provider>
    </AuthSessionContext.Provider>
  );
}

/** 현재 Provider의 세션 객체. 보호 요청·로그아웃·탈퇴를 보낼 때 쓴다. */
export function useAuthSession() {
  const auth = useContext(AuthSessionContext);
  if (!auth) throw new Error('SessionProvider is required.');
  return auth;
}

/** 세션 상태에서 필요한 값만 구독한다. 그 값이 바뀔 때만 다시 그린다. */
export function useSession<T>(selector: (state: SessionState) => T): T {
  return useStore(useAuthSession().store, selector);
}

/** 시작 복원을 다시 시도하거나 건너뛴다. 복원 화면(RestoreGate)만 쓴다. */
export function useRestoreActions() {
  const actions = useContext(RestoreContext);
  if (!actions) throw new Error('SessionProvider is required.');
  return actions;
}

// useSession에 넘기는 selector

export const selectIsAuthenticated = (s: SessionState) => s.tokens !== null;

/** 복원 실패나 서버 거부로 세션이 끝난 이유. 한 번 알리고 clearNotice로 지운다. */
export const selectSessionNotice = sessionNoticeOf;

export const selectRestoreFailure = (s: SessionState) =>
  s.restore.status === 'retryNeeded'
    ? failureOf[s.restore.resumeAt.step]
    : undefined;
