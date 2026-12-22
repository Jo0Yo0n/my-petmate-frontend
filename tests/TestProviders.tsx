// 테스트마다 새 QueryClient로 세션 Provider를 감싼다. 캐시가 테스트 사이에 섞이지 않는다.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { createQueryClient } from '@/lib/queryClient';
import { SessionProvider } from '@/session/SessionProvider';

export const createTestQueryClient = () =>
  // 재시도는 끄고(실패를 바로 보이게), 캐시는 테스트 동안 지우지 않는다.
  createQueryClient({ retry: false, gcTime: Infinity });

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
      <SessionProvider>{children}</SessionProvider>
    </QueryClientProvider>
  );
}
