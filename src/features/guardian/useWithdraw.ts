import { useState } from 'react';
import { useSubmitMutation } from '@/hooks/useSubmitMutation';
import { useAuthSession } from '@/session/SessionProvider';

/**
 * 확인 → POST /api/guardians/me/withdraw. 실패는 확인 창 안에서 알린다.
 * 'done'은 로그인 화면이 작별 인사를, 'session-ended'는 로그인 화면이 안내를 이어받는다.
 */
export function useWithdraw() {
  const auth = useAuthSession();
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const { submit, isPending } = useSubmitMutation({
    mutationFn: () => auth.withdraw(),
  });

  return {
    ask: () => {
      setFailed(false);
      setVisible(true);
    },
    dialog: {
      title: '정말 탈퇴할까요?',
      text: '탈퇴하면 되돌릴 수 없어요.',
      confirmLabel: failed ? '다시 시도' : '탈퇴하기',
      error: failed ? '탈퇴하지 못했어요. 다시 시도해 주세요.' : undefined,
      visible,
      busy: isPending,
      busyLabel: '탈퇴하는 중',
      onCancel: () => setVisible(false),
      onConfirm: () =>
        submit(undefined, {
          onSuccess: (outcome) => {
            if (outcome === 'failed') setFailed(true);
          },
          onError: () => setFailed(true),
        }),
    },
  };
}
