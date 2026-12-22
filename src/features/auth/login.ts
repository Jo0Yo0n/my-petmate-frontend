import { isSession } from '@/api/auth';
import { apiRequest } from '@/api/client';
import type { components } from '@/api/openapi';
import type { AuthSession } from '@/session/authSession';
import { STORE_FAILED_NOTICE } from '@/session/notices';

export type LoginRequest = components['schemas']['LoginRequest'];
// 실패면 사용자에게 보여 줄 문구를 담는다.
export type LoginOutcome =
  { kind: 'done' } | { kind: 'failed'; message: string };

export const LOGIN_FALLBACK =
  '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';

const rejections = new Map([
  ['401 AUTH_INVALID_CREDENTIALS', '이메일 또는 비밀번호를 확인해 주세요.'],
  ['403 ACCOUNT_RESTRICTED', '이용이 제한된 계정이에요.'],
  ['403 ACCOUNT_WITHDRAWN', '탈퇴한 계정이에요.'],
]);

const failed = (message: string): LoginOutcome => ({ kind: 'failed', message });

/**
 * POST /api/auth/login. 성공하면 refresh token을 기기에 저장하고 세션을 시작한다.
 * 화면을 떠나도 끝까지 진행한다. 통신 실패는 자동으로 다시 보내지 않는다.
 */
export async function login(
  auth: AuthSession,
  credentials: LoginRequest,
): Promise<LoginOutcome> {
  const result = await apiRequest('/api/auth/login', {
    method: 'POST',
    json: credentials,
  });
  if (result.kind === 'success' && isSession(result.data)) {
    return (await auth.keepSession(result.data))
      ? { kind: 'done' }
      : failed(STORE_FAILED_NOTICE);
  }
  if (result.kind === 'network-error') {
    return failed(
      '서버에 연결하지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.',
    );
  }
  if (result.kind === 'http-error' && result.error.kind === 'problem') {
    const message = rejections.get(
      `${result.error.status} ${result.error.code}`,
    );
    if (message) return failed(message);
  }
  return failed(LOGIN_FALLBACK);
}
