import { Alert } from 'react-native';
import { useSubmitMutation } from '@/hooks/useSubmitMutation';
import { useAuthSession } from '@/session/SessionProvider';

/**
 * 확인 → 로그아웃. 결과는 기기 로그아웃 완료 여부이고, 서버 폐기 결과는 반영하지 않는다.
 * 로그아웃되면 보호 경로에서 벗어나 로그인 화면으로 간다. 실패만 알린다.
 */
export function useLogout() {
  const auth = useAuthSession();
  const { submit, isPending } = useSubmitMutation({
    mutationFn: () => auth.logout(),
  });

  function failed() {
    Alert.alert('로그아웃 실패', '로그아웃하지 못했어요. 다시 시도해 주세요.', [
      { text: '취소', style: 'cancel' },
      { text: '다시 시도', onPress: logout },
    ]);
  }

  function logout() {
    submit(undefined, {
      onSuccess: (loggedOut) => {
        if (!loggedOut) failed();
      },
      onError: failed,
    });
  }

  function confirmLogout() {
    Alert.alert('로그아웃', '현재 기기에서 로그아웃할까요?', [
      { text: '취소', style: 'cancel' },
      { text: '로그아웃', style: 'destructive', onPress: logout },
    ]);
  }

  return { confirmLogout, isLoggingOut: isPending };
}
