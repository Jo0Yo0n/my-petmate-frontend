import { Alert } from 'react-native';
import { useSubmitMutation } from '@/hooks/useSubmitMutation';
import type { WithdrawOutcome } from '@/session/authSession';
import { useAuthSession } from '@/session/SessionProvider';

/**
 * 확인 → POST /api/guardians/me/withdraw.
 * 'done'은 로그인 화면이 작별 인사를, 'session-ended'는 로그인 화면이 안내를 이어받는다.
 */
export function useWithdraw() {
  const auth = useAuthSession();
  const { submit, isPending } = useSubmitMutation({
    mutationFn: () => auth.withdraw(),
  });

  function respond(outcome: WithdrawOutcome) {
    if (outcome === 'unclear') {
      Alert.alert(
        '탈퇴 결과를 확인하지 못했어요',
        '탈퇴가 처리됐는지 알 수 없어요. 다시 시도해 주세요.',
        [
          { text: '닫기', style: 'cancel' },
          { text: '다시 시도', onPress: withdraw },
        ],
      );
    } else if (outcome === 'cleanup-failed') {
      Alert.alert(
        '기기 정리 실패',
        '탈퇴는 끝났지만 이 기기의 로그인 정보를 지우지 못했어요. 다시 시도해 주세요.',
        [{ text: '다시 시도', onPress: withdraw }],
      );
    }
  }

  function withdraw() {
    submit(undefined, {
      onSuccess: respond,
      onError: () => respond('unclear'),
    });
  }

  function confirmWithdraw() {
    Alert.alert(
      '탈퇴',
      '탈퇴하면 계정을 복구할 수 없고 더 이상 이 계정으로 접근할 수 없어요. 탈퇴할까요?',
      [
        { text: '취소', style: 'cancel' },
        { text: '탈퇴', style: 'destructive', onPress: withdraw },
      ],
    );
  }

  return { confirmWithdraw, isWithdrawing: isPending };
}
