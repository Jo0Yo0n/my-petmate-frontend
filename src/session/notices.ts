import {
  REFRESH_STORE_FAILED,
  WITHDRAWN_BY_USER,
  type SessionState,
} from './authSession';

// 세션이 끝난 이유를 로그인 화면에 한 번 보여 줄 문구로 바꾼다.

export const SESSION_ENDED_NOTICE = '세션이 종료됐어요. 다시 로그인해 주세요.';
export const STORE_FAILED_NOTICE =
  '로그인 정보를 기기에 저장하지 못했어요. 다시 로그인해 주세요.';
export const FAREWELL_NOTICE = '아쉽지만, 다음에 또 만나요.';

// 이 목록에 있는 status·code 조합만 "복원 불가"로 확정한다.
const accountRejections: [string, string][] = [
  ['403 ACCOUNT_RESTRICTED', '이용이 제한된 계정이에요.'],
  ['403 ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.'],
];
export const refreshRejections = new Map([
  ['401 AUTH_REFRESH_INVALID', SESSION_ENDED_NOTICE],
  ...accountRejections,
]);
export const meRejections = new Map([
  ['401 AUTH_TOKEN_INVALID', SESSION_ENDED_NOTICE],
  ...accountRejections,
]);
// 보호 요청이 세션을 끝낸 이유의 안내. 갱신 거부(AUTH_REFRESH_INVALID)와 새 refresh 저장 실패도 여기에 온다.
const protectedRejections = new Map([
  ...meRejections,
  ['401 AUTH_REFRESH_INVALID', SESSION_ENDED_NOTICE],
  [REFRESH_STORE_FAILED, STORE_FAILED_NOTICE],
  [WITHDRAWN_BY_USER, FAREWELL_NOTICE],
]);

/** 복원 실패나 서버 거부로 세션이 끝난 이유. 없으면 undefined다. */
export function sessionNoticeOf({
  restore,
  endedBy,
}: Pick<SessionState, 'restore' | 'endedBy'>) {
  return (
    (restore.status === 'done' ? restore.message : undefined) ??
    (endedBy ? protectedRejections.get(endedBy) : undefined)
  );
}
