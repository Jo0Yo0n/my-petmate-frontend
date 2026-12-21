import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { apiRequest } from '../api/client';
import type { components } from '../api/openapi';
import {
  createAuthSession,
  isTokens,
  problemKey,
  REFRESH_STORE_FAILED,
  type Session,
  type Tokens,
  WITHDRAWN_BY_USER,
  type WithdrawOutcome,
} from './authSession';
import {
  deleteRefreshToken,
  readRefreshToken,
  writeRefreshToken,
} from './tokenStore';

type Guardian = components['schemas']['Guardian'];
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
  // 탈퇴 뒤 기기 정리만 다시 시도한다. 정리했으면 true다.
  finishWithdrawal: () => Promise<boolean>;
  login: (
    credentials: LoginRequest,
    signal: AbortSignal,
  ) => Promise<string | undefined>;
  signup: (
    request: SignupRequest,
    signal: AbortSignal,
  ) => Promise<SignupOutcome>;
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

function isSession(value: unknown): value is Session {
  return isRecord(value) && isGuardian(value.guardian) && isTokens(value);
}

const fallback = '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';
const storeFailure =
  '로그인 정보를 기기에 저장하지 못했어요. 다시 로그인해 주세요.';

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

const sessionEnded = '세션이 종료됐어요. 다시 로그인해 주세요.';
export const FAREWELL_NOTICE = '아쉽지만, 다음에 또 만나요.';

// 이 목록에 있는 status·code 조합만 "복원 불가"로 확정한다.
const accountRejections: [string, string][] = [
  ['403 ACCOUNT_RESTRICTED', '이용이 제한된 계정이에요.'],
  ['403 ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.'],
];
const refreshRejections = new Map([
  ['401 AUTH_REFRESH_INVALID', sessionEnded],
  ...accountRejections,
]);
const meRejections = new Map([
  ['401 AUTH_TOKEN_INVALID', sessionEnded],
  ...accountRejections,
]);
// 보호 요청이 세션을 끝낸 이유의 안내. 갱신 거부(AUTH_REFRESH_INVALID)와 새 refresh 저장 실패도 여기에 온다.
const protectedRejections = new Map([
  ...meRejections,
  ['401 AUTH_REFRESH_INVALID', sessionEnded],
  [REFRESH_STORE_FAILED, storeFailure],
  [WITHDRAWN_BY_USER, FAREWELL_NOTICE],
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
  // Provider마다 세션 하나를 만든다. 다시 마운트하면 새 세션으로 시작한다.
  const [auth] = useState(createAuthSession);
  const session = useSyncExternalStore(auth.subscribe, auth.getSession);
  const endedBy = useSyncExternalStore(auth.subscribe, auth.getEndedBy);
  const [restoreState, setRestoreState] = useState<RestoreState>({
    status: 'restoring',
  });
  const restoring = useRef<Promise<void> | null>(null);

  // read -> refresh -> save -> me 순서로 복원한다. 각 단계에서 실패하면 retryNeeded 상태로 바뀌고, resumeAt에 재시도를 시작할 단계를 기록한다.
  const restore = useCallback(
    async (start: RestoreStep) => {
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
              auth.start({ accessToken, refreshToken, guardian: result.data });
              setRestoreState({ status: 'done' });
              return;
            }
            const key = problemKey(result);
            const message = meRejections.get(key ?? '');
            if (message) {
              // 삭제에 실패해도 복원은 끝낸다. 남은 토큰은 서버가 이미 거부한 값이라
              // 다음 시작 때 다시 거부되고, 그때 다시 삭제한다.
              await discardRefreshToken();
              setRestoreState({ status: 'done', message });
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
            setRestoreState({ status: 'retryNeeded', resumeAt });
            return;
          }
        }
      }
    },
    [auth],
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
    if (restoreState.status !== 'retryNeeded') return Promise.resolve();
    return restoreOnce(restoreState.resumeAt);
  }, [restoreOnce, restoreState]);

  const skipRestore = useCallback(() => {
    setRestoreState((current) =>
      current.status === 'retryNeeded' ? { status: 'done' } : current,
    );
  }, []);

  const clearSessionNotice = useCallback(() => {
    setRestoreState((current) =>
      current.status === 'done' && current.message
        ? { status: 'done' }
        : current,
    );
    auth.clearEndedBy();
  }, [auth]);

  // 로그인·가입 응답의 토큰을 저장하고 세션을 시작한다. 저장에 실패하면 false다.
  async function keepSession(
    { accessToken, refreshToken, guardian }: Session,
    signal: AbortSignal,
  ) {
    try {
      await writeRefreshToken(refreshToken);
    } catch {
      // 기기에 저장하지 못한 토큰이 서버에 남지 않게 폐기를 요청한다.
      // 결과는 기다리지 않는다. 실패하면 서버 만료까지 남는다.
      apiRequest('/api/auth/logout', {
        method: 'POST',
        json: { refreshToken },
      }).catch(() => {});
      return false;
    }

    // 삭제에 실패하면 로그인을 완료해 기기에 남은 토큰과 메모리 세션을 맞춘다.
    // 사용자가 모르는 저장 세션을 남기지 않기 위해서다.
    if (signal.aborted && (await discardRefreshToken())) return true;
    auth.start({ accessToken, refreshToken, guardian });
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
        : storeFailure;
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
      const generation = auth.getGeneration();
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
      const generation = auth.getGeneration();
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
      return auth.getGeneration() === generation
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
  const finishWithdrawal = useCallback(() => auth.finishWithdrawal(), [auth]);

  return (
    <SessionContext.Provider
      value={{
        guardian: session?.guardian ?? null,
        restoreStatus: restoreState.status,
        restoreFailure:
          restoreState.status === 'retryNeeded'
            ? failureOf[restoreState.resumeAt.step]
            : undefined,
        sessionNotice:
          (restoreState.status === 'done' ? restoreState.message : undefined) ??
          (endedBy ? protectedRejections.get(endedBy) : undefined),
        retryRestore,
        skipRestore,
        clearSessionNotice,
        login,
        signup,
        loadGuardian,
        updateProfile,
        logout,
        withdraw,
        finishWithdrawal,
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
