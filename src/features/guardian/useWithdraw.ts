import { useState } from 'react';
import { useSubmitMutation } from '@/hooks/useSubmitMutation';
import type { WithdrawOutcome } from '@/session/authSession';
import { useAuthSession } from '@/session/SessionProvider';

type Problem = Extract<WithdrawOutcome, 'unclear' | 'cleanup-failed'>;

const copies = {
  ask: {
    title: '정말 탈퇴할까요?',
    text: '탈퇴하면 되돌릴 수 없어요.',
    confirmLabel: '탈퇴하기',
  },
  unclear: {
    title: '정말 탈퇴할까요?',
    text: '탈퇴하면 되돌릴 수 없어요.',
    confirmLabel: '다시 시도',
    error: '탈퇴 결과를 확인하지 못했어요. 다시 시도해 주세요.',
  },
  'cleanup-failed': {
    title: '탈퇴는 끝났어요',
    text: '이 기기에 남은 정보만 정리하면 돼요.',
    confirmLabel: '다시 시도',
    error: '이 기기의 로그인 정보를 지우지 못했어요.',
  },
};

/**
 * 확인 → POST /api/guardians/me/withdraw. 실패는 확인 창 안에서 알린다.
 * 'done'은 로그인 화면이 작별 인사를, 'session-ended'는 로그인 화면이 안내를 이어받는다.
 */
export function useWithdraw() {
  const auth = useAuthSession();
  const [visible, setVisible] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const { submit, isPending } = useSubmitMutation({
    mutationFn: () => auth.withdraw(),
  });

  return {
    ask: () => {
      setProblem(undefined);
      setVisible(true);
    },
    dialog: {
      ...copies[problem ?? 'ask'],
      visible,
      busy: isPending,
      busyLabel: '탈퇴하는 중',
      // 탈퇴가 끝났으면 되돌아갈 곳이 없으므로 취소를 두지 않는다.
      onCancel:
        problem === 'cleanup-failed' ? undefined : () => setVisible(false),
      onConfirm: () =>
        submit(undefined, {
          onSuccess: (outcome) => {
            if (outcome === 'unclear' || outcome === 'cleanup-failed')
              setProblem(outcome);
          },
          onError: () => setProblem('unclear'),
        }),
    },
  };
}
