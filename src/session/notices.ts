import {
  REFRESH_STORE_FAILED,
  WITHDRAWN_BY_USER,
  type SessionState,
} from './authSession';

/**
 * 세션이 끝난 뒤 사용자에게 알릴 일. 종류마다 알리는 자리가 다르다.
 * - relogin: 보던 중에 로그인이 풀렸다. 보던 화면 위의 알림 창
 * - restore-failed: 앱을 열 때 저장된 로그인을 쓸 수 없었다. 로그인 화면의 짧은 알림
 * - restricted, withdrawn: 로그인할 수 없는 계정이다. 로그인 화면의 오류 문구
 * - farewell: 사용자가 직접 탈퇴했다. 로그인 화면의 짧은 알림
 */
export type SessionNotice =
  'relogin' | 'restore-failed' | 'restricted' | 'withdrawn' | 'farewell';

const accountRejections: [string, SessionNotice][] = [
  ['403 ACCOUNT_RESTRICTED', 'restricted'],
  ['403 ACCOUNT_WITHDRAWN', 'withdrawn'],
];

// 복원 중에는 이 목록에 있는 status·code 조합만 "복원 불가"로 확정한다.
export const refreshRejections = new Map<string, SessionNotice>([
  ['401 AUTH_REFRESH_INVALID', 'restore-failed'],
  ...accountRejections,
]);
export const meRejections = new Map<string, SessionNotice>([
  ['401 AUTH_TOKEN_INVALID', 'restore-failed'],
  ...accountRejections,
]);
// 보호 요청이 세션을 끝낸 이유. 갱신 거부와 새 refresh 저장 실패도 여기에 온다.
const endings = new Map<string, SessionNotice>([
  ['401 AUTH_TOKEN_INVALID', 'relogin'],
  ['401 AUTH_REFRESH_INVALID', 'relogin'],
  [REFRESH_STORE_FAILED, 'relogin'],
  [WITHDRAWN_BY_USER, 'farewell'],
  ...accountRejections,
]);

/** 아직 알리지 않은 일. 직접 로그아웃했거나 알릴 것이 없으면 undefined다. */
export function sessionNoticeOf({
  restore,
  endedBy,
}: Pick<SessionState, 'restore' | 'endedBy'>): SessionNotice | undefined {
  return (
    (restore.status === 'done' ? restore.notice : undefined) ??
    (endedBy ? endings.get(endedBy) : undefined)
  );
}
