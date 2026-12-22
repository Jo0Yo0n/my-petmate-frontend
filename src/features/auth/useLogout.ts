import { useSubmitMutation } from '@/hooks/useSubmitMutation';
import { useAuthSession } from '@/session/SessionProvider';

/** 결과는 기기 로그아웃 완료 여부다. 서버 폐기 결과는 반영하지 않는다. */
export function useLogout() {
  const auth = useAuthSession();
  return useSubmitMutation({ mutationFn: () => auth.logout() });
}
