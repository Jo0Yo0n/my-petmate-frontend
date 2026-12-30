import { isSession } from '@/api/auth';
import { apiRequest } from '@/api/client';
import type { components } from '@/api/openapi';
import type { AuthSession } from '@/session/authSession';

export type LoginRequest = components['schemas']['LoginRequest'];
/**
 * 로그인하지 못한 이유. 이유마다 알리는 자리가 다르다.
 * 'not-stored'는 서버는 받아들였지만 기기에 로그인 정보를 저장하지 못했다는 뜻이다.
 */
export type LoginFailure =
  'credentials' | 'restricted' | 'withdrawn' | 'not-stored' | 'failed';
export type LoginOutcome =
  { kind: 'done' } | { kind: 'failed'; reason: LoginFailure };

const rejections = new Map<string, LoginFailure>([
  ['401 AUTH_INVALID_CREDENTIALS', 'credentials'],
  ['403 ACCOUNT_RESTRICTED', 'restricted'],
  ['403 ACCOUNT_WITHDRAWN', 'withdrawn'],
]);

const failed = (reason: LoginFailure): LoginOutcome => ({
  kind: 'failed',
  reason,
});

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
      : failed('not-stored');
  }
  if (result.kind === 'http-error' && result.error.kind === 'problem') {
    const { status, code } = result.error;
    return failed(rejections.get(`${status} ${code}`) ?? 'failed');
  }
  return failed('failed');
}
