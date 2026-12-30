import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { guardianKeys, isGuardian, type Guardian } from '@/api/guardians';
import { RequestError } from '@/api/requestError';
import { dataOrThrow, type AuthSession } from '@/session/authSession';
import {
  selectIsAuthenticated,
  useAuthSession,
  useSession,
} from '@/session/SessionProvider';

/**
 * GET /api/guardians/me. 응답이 Guardian 계약과 다르면 실패로 본다.
 * 서버가 세션을 거부하면 auth.request가 세션을 끝내고 캐시도 비운다.
 */
export async function fetchGuardian(
  auth: AuthSession,
  signal: AbortSignal,
): Promise<Guardian> {
  const data = dataOrThrow(await auth.request('/api/guardians/me', { signal }));
  if (!isGuardian(data)) throw new RequestError('invalid-response');
  return data;
}

/**
 * 현재 세션의 내 정보. 로그인 응답이 넣어 둔 값이 신선하면 요청하지 않는다.
 * 키에 세션 세대가 들어 있어 끝난 세션의 늦은 응답은 이 화면에 보이지 않는다.
 */
export function useGuardianQuery() {
  const auth = useAuthSession();
  const generation = useSession((s) => s.generation);
  const isAuthenticated = useSession(selectIsAuthenticated);
  const isFocused = useIsFocused();
  return useQuery({
    queryKey: guardianKeys.me(generation),
    queryFn: ({ signal }) => fetchGuardian(auth, signal),
    enabled: isAuthenticated,
    // 탭 화면은 닫히지 않고 남는다. 보고 있을 때만 구독해 돌아올 때 오래된 정보를 다시 조회한다.
    subscribed: isFocused,
  });
}
