import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest, type ApiResult } from '../api/client';
import type { components } from '../api/openapi';
import {
  deleteRefreshToken,
  readRefreshToken,
  writeRefreshToken,
} from './tokenStore';

type Guardian = components['schemas']['Guardian'];
type LoginRequest = components['schemas']['LoginRequest'];
type Session = Pick<
  components['schemas']['AuthResponse'],
  'accessToken' | 'refreshToken' | 'guardian'
>;

type Tokens = Pick<
  components['schemas']['TokenResponse'],
  'accessToken' | 'refreshToken'
>;

type RestoreStep =
  | { step: 'read' }
  | { step: 'refresh'; staleRefreshToken: string }
  | { step: 'save'; tokens: Tokens }
  | { step: 'me'; tokens: Tokens };

// 'done'은 복원이 끝났다는 뜻이다. 인증 여부는 session 유무로 판단한다.
type RestoreState =
  | { status: 'restoring' }
  | { status: 'retryNeeded'; resumeAt: RestoreStep }
  | { status: 'done'; message?: string };

// 재시도 화면에 보여 줄 실패 원인
export type RestoreFailure = 'storage' | 'server' | 'guardian';

const failureOf: Record<RestoreStep['step'], RestoreFailure> = {
  read: 'storage',
  refresh: 'server',
  save: 'storage',
  me: 'guardian',
};

type Auth = {
  guardian: Guardian | null;
  restoreStatus: RestoreState['status'];
  restoreFailure: RestoreFailure | undefined;
  restoreMessage: string | undefined;
  retryRestore: () => Promise<void>;
  skipRestore: () => void;
  clearRestoreMessage: () => void;
  loadGuardian: (signal: AbortSignal) => Promise<boolean | string>;
  logout: () => Promise<boolean>;
  login: (
    credentials: LoginRequest,
    signal: AbortSignal,
  ) => Promise<string | undefined>;
};

const SessionContext = createContext<Auth | null>(null);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isGuardian(g: unknown): g is Guardian {
  if (!isRecord(g)) return false;
  return (
    typeof g.id === 'string' &&
    typeof g.email === 'string' &&
    typeof g.nickname === 'string' &&
    g.status === 'active' &&
    (g.profileType === 'individual'
      ? g.gender === 'female' || g.gender === 'male'
      : (g.profileType === 'couple' || g.profileType === 'family') &&
        (g.gender === null || g.gender === 'female' || g.gender === 'male')) &&
    (g.discoveryStatus === 'searching' || g.discoveryStatus === 'paused') &&
    (g.photoUrl === null || typeof g.photoUrl === 'string') &&
    Array.isArray(g.activityRegions) &&
    g.activityRegions.every(
      (region: unknown) =>
        isRecord(region) &&
        typeof region.id === 'string' &&
        Array.isArray(region.path) &&
        region.path.length >= 1 &&
        region.path.length <= 3 &&
        region.path.every(
          (segment: unknown) =>
            isRecord(segment) &&
            (segment.level === 'sido' ||
              segment.level === 'sgg' ||
              segment.level === 'umd') &&
            typeof segment.name === 'string',
        ),
    ) &&
    Array.isArray(g.availableTimeSlots) &&
    g.availableTimeSlots.every(
      (slot: unknown) =>
        isRecord(slot) &&
        typeof slot.dayOfWeek === 'string' &&
        /^(mon|tue|wed|thu|fri|sat|sun)$/.test(slot.dayOfWeek) &&
        typeof slot.startTime === 'string' &&
        typeof slot.endTime === 'string',
    )
  );
}

function isTokens(value: unknown): value is Tokens {
  return (
    isRecord(value) &&
    typeof value.accessToken === 'string' &&
    !!value.accessToken.trim() &&
    typeof value.refreshToken === 'string' &&
    !!value.refreshToken.trim()
  );
}

function isSession(value: unknown): value is Session {
  return isRecord(value) && isGuardian(value.guardian) && isTokens(value);
}

const fallback = '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';
const storeFailure =
  '로그인 정보를 기기에 저장하지 못했어요. 다시 로그인해 주세요.';

const sessionEnded = '세션이 종료됐어요. 다시 로그인해 주세요.';

// 이 목록에 있는 코드만 "복원 불가"로 확정한다.
const accountRejections: [string, string][] = [
  ['ACCOUNT_RESTRICTED', '이용이 제한된 계정이에요.'],
  ['ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.'],
];
const refreshRejections = new Map([
  ['AUTH_REFRESH_INVALID', sessionEnded],
  ...accountRejections,
]);
const meRejections = new Map([
  ['AUTH_TOKEN_INVALID', sessionEnded],
  ...accountRejections,
]);

function problemCode(result: ApiResult): string | undefined {
  return result.kind === 'http-error' && result.error.kind === 'problem'
    ? result.error.code
    : undefined;
}

async function discardRefreshToken(): Promise<boolean> {
  try {
    await deleteRefreshToken();
    return true;
  } catch {
    return false;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [restoreState, setRestoreState] = useState<RestoreState>({
    status: 'restoring',
  });
  const restoring = useRef<Promise<void> | null>(null);

  // read -> refresh -> save -> me 순서로 복원한다. 각 단계에서 실패하면 retryNeeded 상태로 바뀌고, resumeAt에 재시도를 시작할 단계를 기록한다.
  const restore = useCallback(async (start: RestoreStep) => {
    let current: RestoreStep = start;
    setRestoreState({ status: 'restoring' });

    let hasRefreshedOnExpiry = false;
    while (true) {
      switch (current.step) {
        case 'read': {
          let storedToken: string | null;
          try {
            storedToken = await readRefreshToken();
          } catch {
            setRestoreState({ status: 'retryNeeded', resumeAt: current });
            return;
          }
          if (!storedToken) {
            setRestoreState({ status: 'done' });
            return;
          }
          current = { step: 'refresh', staleRefreshToken: storedToken };
          break;
        }
        case 'refresh': {
          const result = await apiRequest('/api/auth/refresh', {
            method: 'POST',
            json: { refreshToken: current.staleRefreshToken },
          });
          if (result.kind === 'success' && isTokens(result.data)) {
            current = { step: 'save', tokens: result.data };
            break;
          }
          const message = refreshRejections.get(problemCode(result) ?? '');
          if (message) {
            // 삭제에 실패해도 복원은 끝낸다. 남은 토큰은 서버가 이미 거부한 값이라
            // 다음 시작 때 다시 거부되고, 그때 다시 삭제한다.
            await discardRefreshToken();
            setRestoreState({ status: 'done', message });
            return;
          }
          setRestoreState({ status: 'retryNeeded', resumeAt: current });
          return;
        }
        case 'save': {
          try {
            await writeRefreshToken(current.tokens.refreshToken);
          } catch {
            setRestoreState({ status: 'retryNeeded', resumeAt: current });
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
            setSession({ accessToken, refreshToken, guardian: result.data });
            setRestoreState({ status: 'done' });
            return;
          }
          const code = problemCode(result);
          const message = meRejections.get(code ?? '');
          if (message) {
            // 삭제에 실패해도 복원은 끝낸다. 남은 토큰은 서버가 이미 거부한 값이라
            // 다음 시작 때 다시 거부되고, 그때 다시 삭제한다.
            await discardRefreshToken();
            setRestoreState({ status: 'done', message });
            return;
          }
          let resumeAt: RestoreStep = current;
          if (code === 'AUTH_TOKEN_EXPIRED') {
            resumeAt = { step: 'refresh', staleRefreshToken: refreshToken };

            if (!hasRefreshedOnExpiry) {
              hasRefreshedOnExpiry = true;
              current = resumeAt;
              break;
            }
          }
          setRestoreState({ status: 'retryNeeded', resumeAt });
          return;
        }
      }
    }
  }, []);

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
    if (restoreState.status !== 'retryNeeded') return Promise.resolve();
    return restoreOnce(restoreState.resumeAt);
  }, [restoreOnce, restoreState]);

  const skipRestore = useCallback(() => {
    setRestoreState((current) =>
      current.status === 'retryNeeded' ? { status: 'done' } : current,
    );
  }, []);

  const clearRestoreMessage = useCallback(() => {
    setRestoreState((current) =>
      current.status === 'done' && current.message
        ? { status: 'done' }
        : current,
    );
  }, []);

  async function login(credentials: LoginRequest, signal: AbortSignal) {
    const result = await apiRequest('/api/auth/login', {
      method: 'POST',
      json: credentials,
      signal,
    });
    if (signal.aborted) return;
    if (result.kind === 'success' && isSession(result.data)) {
      const { accessToken, refreshToken, guardian } = result.data;
      try {
        await writeRefreshToken(refreshToken);
      } catch {
        return storeFailure;
      }

      // 삭제에 실패하면 로그인을 완료해 기기에 남은 토큰과 메모리 세션을 맞춘다.
      // 사용자가 모르는 저장 세션을 남기지 않기 위해서다.
      if (signal.aborted && (await discardRefreshToken())) return;
      setSession({ accessToken, refreshToken, guardian });
      return;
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

  const accessToken = session?.accessToken;
  const loadGuardian = useCallback(
    async (signal: AbortSignal) => {
      if (!accessToken) return false;
      const result = await apiRequest('/api/guardians/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      if (signal.aborted) return false;
      if (result.kind === 'success' && isGuardian(result.data)) {
        const guardian = result.data;
        setSession((current) =>
          current?.accessToken === accessToken
            ? { ...current, guardian }
            : current,
        );
        return true;
      }
      if (result.kind === 'http-error' && result.error.kind === 'problem') {
        const { status, code } = result.error;
        let message: string | undefined;
        if (
          status === 401 &&
          (code === 'AUTH_TOKEN_EXPIRED' || code === 'AUTH_TOKEN_INVALID')
        ) {
          message = '세션이 종료됐어요. 다시 로그인해 주세요.';
        } else if (status === 403 && code === 'ACCOUNT_RESTRICTED') {
          message = '이용이 제한된 계정이에요.';
        } else if (status === 403 && code === 'ACCOUNT_WITHDRAWN') {
          message = '탈퇴한 계정이에요.';
        }
        if (message) {
          setSession((current) =>
            current?.accessToken === accessToken ? null : current,
          );
          return message;
        }
      }
      return false;
    },
    [accessToken],
  );

  // 기기 로그아웃 완료 여부를 반환한다. 서버 폐기 결과는 반영하지 않는다.
  async function logout() {
    const refreshToken = session?.refreshToken;
    if (refreshToken) {
      // 결과를 쓰지 않으므로 기다리지 않는다.
      apiRequest('/api/auth/logout', {
        method: 'POST',
        json: { refreshToken },
      }).catch(() => {});
    }
    // 삭제에 실패하면 토큰이 기기에 남아 재시작 때 복원되므로 세션을 유지한다.
    if (!(await discardRefreshToken())) return false;
    setSession((current) =>
      current?.refreshToken === refreshToken ? null : current,
    );
    return true;
  }

  return (
    <SessionContext.Provider
      value={{
        guardian: session?.guardian ?? null,
        restoreStatus: restoreState.status,
        restoreFailure:
          restoreState.status === 'retryNeeded'
            ? failureOf[restoreState.resumeAt.step]
            : undefined,
        restoreMessage:
          restoreState.status === 'done' ? restoreState.message : undefined,
        retryRestore,
        skipRestore,
        clearRestoreMessage,
        login,
        loadGuardian,
        logout,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const auth = useContext(SessionContext);
  if (!auth) throw new Error('SessionProvider is required.');
  return auth;
}
