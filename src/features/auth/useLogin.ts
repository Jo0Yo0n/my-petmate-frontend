import { useSubmitMutation } from '@/hooks/useSubmitMutation';
import { useAuthSession } from '@/session/SessionProvider';
import { login, type LoginRequest } from './login';

// 세션 시작은 login() 안에서 한다. 화면을 떠나 mutate 콜백이 불리지 않아도 로그인된다.
export function useLogin() {
  const auth = useAuthSession();
  return useSubmitMutation({
    mutationFn: (credentials: LoginRequest) => login(auth, credentials),
  });
}
