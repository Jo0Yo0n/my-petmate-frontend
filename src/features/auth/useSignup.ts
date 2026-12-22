import { useSubmitMutation } from '@/hooks/useSubmitMutation';
import { useAuthSession } from '@/session/SessionProvider';
import { signup, type SignupRequest } from './signup';

// 세션 시작은 signup() 안에서 한다. 화면을 떠나 mutate 콜백이 불리지 않아도 로그인된다.
export function useSignup() {
  const auth = useAuthSession();
  return useSubmitMutation({
    mutationFn: (request: SignupRequest) => signup(auth, request),
  });
}
