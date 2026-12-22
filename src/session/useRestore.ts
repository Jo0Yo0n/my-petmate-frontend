import { useCallback, useEffect, useRef } from 'react';
import { apiRequest } from '@/api/client';
import { isGuardian } from '@/api/guardians';
import { isTokens } from '@/api/auth';
import {
  problemKey,
  type AuthSession,
  type RestoreState,
  type RestoreStep,
} from './authSession';
import { meRejections, refreshRejections } from './notices';
import {
  deleteRefreshToken,
  readRefreshToken,
  writeRefreshToken,
} from './tokenStore';

// 재시도 화면에 보여 줄 실패 원인
export type RestoreFailure = 'storage' | 'server' | 'guardian';

export const failureOf: Record<RestoreStep['step'], RestoreFailure> = {
  read: 'storage',
  refresh: 'server',
  save: 'storage',
  me: 'guardian',
};

async function discardRefreshToken(): Promise<boolean> {
  try {
    await deleteRefreshToken();
    return true;
  } catch {
    return false;
  }
}

/**
 * 앱 시작 때 저장된 refresh token으로 세션을 복원한다.
 * read → refresh → save → me 순서다. 실패하면 retryNeeded가 되고 resumeAt에 다시 시작할 단계를 남긴다.
 */
export function useRestore(auth: AuthSession) {
  const restoring = useRef<Promise<void> | null>(null);
  const setRestore = useCallback(
    (restore: RestoreState) => auth.store.setState({ restore }),
    [auth],
  );

  const restore = useCallback(
    async (start: RestoreStep) => {
      let current: RestoreStep = start;
      setRestore({ status: 'restoring' });

      let hasRefreshedOnExpiry = false;
      while (true) {
        switch (current.step) {
          case 'read': {
            let storedToken: string | null;
            try {
              storedToken = await readRefreshToken();
            } catch {
              setRestore({ status: 'retryNeeded', resumeAt: current });
              return;
            }
            if (!storedToken) {
              setRestore({ status: 'done' });
              return;
            }
            current = { step: 'refresh', staleRefreshToken: storedToken };
            break;
          }
          case 'refresh': {
            const result = await auth.refresh(current.staleRefreshToken);
            if (result.kind === 'success' && isTokens(result.data)) {
              current = { step: 'save', tokens: result.data };
              break;
            }
            const message = refreshRejections.get(problemKey(result) ?? '');
            if (message) {
              // 삭제에 실패해도 복원은 끝낸다. 남은 토큰은 서버가 이미 거부한 값이라
              // 다음 시작 때 다시 거부되고, 그때 다시 삭제한다.
              await discardRefreshToken();
              setRestore({ status: 'done', message });
              return;
            }
            setRestore({ status: 'retryNeeded', resumeAt: current });
            return;
          }
          case 'save': {
            try {
              await writeRefreshToken(current.tokens.refreshToken);
            } catch {
              setRestore({ status: 'retryNeeded', resumeAt: current });
              return;
            }
            current = { step: 'me', tokens: current.tokens };
            break;
          }
          case 'me': {
            const { accessToken, refreshToken } = current.tokens;
            const result = await apiRequest('/api/guardians/me', {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (result.kind === 'success' && isGuardian(result.data)) {
              auth.start({ accessToken, refreshToken, guardian: result.data });
              setRestore({ status: 'done' });
              return;
            }
            const key = problemKey(result);
            const message = meRejections.get(key ?? '');
            if (message) {
              // 삭제에 실패해도 복원은 끝낸다. 남은 토큰은 서버가 이미 거부한 값이라
              // 다음 시작 때 다시 거부되고, 그때 다시 삭제한다.
              await discardRefreshToken();
              setRestore({ status: 'done', message });
              return;
            }
            let resumeAt: RestoreStep = current;
            if (key === '401 AUTH_TOKEN_EXPIRED') {
              resumeAt = { step: 'refresh', staleRefreshToken: refreshToken };

              if (!hasRefreshedOnExpiry) {
                hasRefreshedOnExpiry = true;
                current = resumeAt;
                break;
              }
            }
            setRestore({ status: 'retryNeeded', resumeAt });
            return;
          }
        }
      }
    },
    [auth, setRestore],
  );

  const restoreOnce = useCallback(
    (start: RestoreStep) => {
      if (restoring.current === null) {
        restoring.current = restore(start).finally(() => {
          restoring.current = null;
        });
      }
      return restoring.current;
    },
    [restore],
  );

  useEffect(() => {
    void restoreOnce({ step: 'read' });
  }, [restoreOnce]);

  const retryRestore = useCallback(() => {
    if (restoring.current) return restoring.current;
    const { restore: state } = auth.store.getState();
    if (state.status !== 'retryNeeded') return Promise.resolve();
    return restoreOnce(state.resumeAt);
  }, [auth, restoreOnce]);

  const skipRestore = useCallback(() => {
    const { restore: state } = auth.store.getState();
    if (state.status === 'retryNeeded') setRestore({ status: 'done' });
  }, [auth, setRestore]);

  return { retryRestore, skipRestore };
}
