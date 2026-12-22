import { isSession } from '@/api/auth';
import { apiRequest } from '@/api/client';
import type { components } from '@/api/openapi';
import { problemKey, type AuthSession } from '@/session/authSession';

export type SignupRequest = components['schemas']['SignupRequest'];
type FieldError = components['schemas']['FieldError'];

export type SignupOutcome =
  // 계정을 만들고 로그인했다.
  | { kind: 'done' }
  // 계정은 만들어졌지만 refresh token을 기기에 저장하지 못했다.
  | { kind: 'not-stored' }
  // 계정이 만들어졌는지 알 수 없다. 같은 요청을 자동으로 다시 보내지 않는다.
  | { kind: 'unclear' }
  | { kind: 'rejected'; fieldErrors: FieldError[] }
  // 고칠 입력을 알 수 없는 400. 같은 요청을 다시 보내도 실패한다.
  | { kind: 'invalid-request' }
  | { kind: 'failed' };

const conflicts = new Map<string, FieldError>([
  [
    '409 EMAIL_ALREADY_EXISTS',
    { field: 'email', reason: '이미 가입된 이메일이에요.' },
  ],
  [
    '409 NICKNAME_ALREADY_EXISTS',
    { field: 'nickname', reason: '이미 사용 중인 닉네임이에요.' },
  ],
]);

/**
 * POST /api/auth/signup. 성공하면 refresh token을 기기에 저장하고 세션을 시작한다.
 * 화면을 떠나도 끝까지 진행한다.
 */
export async function signup(
  auth: AuthSession,
  request: SignupRequest,
): Promise<SignupOutcome> {
  const result = await apiRequest('/api/auth/signup', {
    method: 'POST',
    json: request,
  });
  if (result.kind === 'success' && isSession(result.data)) {
    return (await auth.keepSession(result.data))
      ? { kind: 'done' }
      : { kind: 'not-stored' };
  }
  if (result.kind !== 'http-error') return { kind: 'unclear' };
  const conflict = conflicts.get(problemKey(result) ?? '');
  if (conflict) return { kind: 'rejected', fieldErrors: [conflict] };
  const { error } = result;
  if (error.status !== 400) return { kind: 'failed' };
  return error.kind === 'problem' && error.fieldErrors?.length
    ? { kind: 'rejected', fieldErrors: error.fieldErrors }
    : { kind: 'invalid-request' };
}
