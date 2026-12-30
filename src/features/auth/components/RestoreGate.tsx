import type { ReactNode } from 'react';
import { useRestoreActions, useSession } from '@/session/SessionProvider';
import { OpeningScreen } from './OpeningScreen';

// 시작 복원이 끝나기 전에는 children(라우터·로그인·보호 화면)을 마운트하지 않는다.
export function RestoreGate({ children }: { children: ReactNode }) {
  const status = useSession((s) => s.restore.status);
  const { retryRestore, skipRestore } = useRestoreActions();
  if (status === 'done') return children;
  return (
    <OpeningScreen
      failure={
        status === 'retryNeeded'
          ? { onRetry: () => void retryRestore(), onLogin: skipRestore }
          : undefined
      }
    />
  );
}
