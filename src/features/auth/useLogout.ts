import { useState } from 'react';
import { useSubmitMutation } from '@/hooks/useSubmitMutation';
import { useAuthSession } from '@/session/SessionProvider';

const FAILED = '로그아웃하지 못했어요. 다시 시도해 주세요.';

/**
 * 확인 → 로그아웃. 결과는 기기 로그아웃 완료 여부이고, 서버 폐기 결과는 반영하지 않는다.
 * 로그아웃되면 보호 경로에서 벗어나 로그인 화면으로 간다. 실패만 확인 창 안에서 알린다.
 */
export function useLogout() {
  const auth = useAuthSession();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string>();
  const { submit, isPending } = useSubmitMutation({
    mutationFn: () => auth.logout(),
  });

  return {
    ask: () => {
      setError(undefined);
      setVisible(true);
    },
    dialog: {
      visible,
      error,
      busy: isPending,
      onCancel: () => setVisible(false),
      onConfirm: () =>
        submit(undefined, {
          onSuccess: (loggedOut) => {
            if (!loggedOut) setError(FAILED);
          },
          onError: () => setError(FAILED),
        }),
    },
  };
}
