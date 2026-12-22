import { isGuardian, type Guardian } from './guardians';
import { isRecord } from './isRecord';
import type { components } from './openapi';

export type Tokens = Pick<
  components['schemas']['TokenResponse'],
  'accessToken' | 'refreshToken'
>;
/** 로그인·가입 성공 응답에서 앱이 쓰는 부분 */
export type Session = Tokens & { guardian: Guardian };

export function isTokens(value: unknown): value is Tokens {
  return (
    isRecord(value) &&
    typeof value.accessToken === 'string' &&
    !!value.accessToken.trim() &&
    typeof value.refreshToken === 'string' &&
    !!value.refreshToken.trim()
  );
}

export function isSession(value: unknown): value is Session {
  return isRecord(value) && isGuardian(value.guardian) && isTokens(value);
}
