// 테스트마다 새 QueryClient로 세션 Provider를 감싼다. 캐시가 테스트 사이에 섞이지 않는다.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { ToastProvider } from '@/components/Toast';
import { createQueryClient } from '@/lib/queryClient';
import type { AuthSession } from '@/session/authSession';
import {
  selectIsAuthenticated,
  SessionProvider,
  useAuthSession,
} from '@/session/SessionProvider';

const clients = new Set<QueryClient>();

// 재시도는 끄고(실패를 바로 보이게), 캐시는 테스트 동안 지우지 않는다.
export function createTestQueryClient() {
  const client = createQueryClient({ retry: false, gcTime: Infinity });
  clients.add(client);
  return client;
}

/**
 * 화면을 unmount한 뒤에 부른다. 쿼리가 직접 정한 gcTime(예: 지역 24시간)
 * 타이머가 남으면 Jest가 끝나지 않는다.
 */
export function clearTestQueryClients() {
  clients.forEach((client) => client.clear());
  clients.clear();
}

export function TestSessionProvider({
  children,
  client: given,
}: {
  children: ReactNode;
  // 캐시를 직접 확인할 테스트만 넘긴다.
  client?: QueryClient;
}) {
  const [client] = useState(() => given ?? createTestQueryClient());
  return (
    <QueryClientProvider client={client}>
      <SessionProvider>
        <SessionProbe />
        <ToastProvider>{children}</ToastProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}

let auth: AuthSession;
function SessionProbe() {
  const current = useAuthSession();
  useEffect(() => {
    auth = current;
  }, [current]);
  return null;
}

/** 지금 로그인한 상태인지. 어느 화면으로 갈지는 라우터가 이 값으로 정한다. */
export const isSignedIn = () => selectIsAuthenticated(auth.store.getState());
