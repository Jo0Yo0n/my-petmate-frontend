import { useEffect } from 'react';
import { useToast } from '@/components/Toast';
import { sessionNoticeOf } from '@/session/notices';
import {
  selectSessionNotice,
  useAuthSession,
  useSession,
} from '@/session/SessionProvider';
import { accountMessages } from './login';

/**
 * 세션이 끝난 이유를 로그인 화면에서 알린다. 짧은 알림은 한 번 띄우고 지운다.
 * 로그인할 수 없는 계정이라는 안내는 다시 로그인을 누를 때까지(clear) 남긴다.
 */
export function useLoginNotice() {
  const auth = useAuthSession();
  const toast = useToast();
  const notice = useSession(selectSessionNotice);
  useEffect(() => {
    // 렌더 때의 값이 아니라 지금 값을 본다. 이미 알렸으면 다시 알리지 않는다.
    const current = sessionNoticeOf(auth.store.getState());
    if (current === 'restore-failed')
      toast.show({ kind: 'changed', text: '다시 로그인해 주세요' });
    else if (current === 'farewell')
      toast.show({ kind: 'done', text: '탈퇴했어요' });
    else return;
    auth.clearNotice();
  }, [notice, auth, toast]);
  return {
    accountError:
      notice === 'restricted' || notice === 'withdrawn'
        ? accountMessages[notice]
        : undefined,
    clear: auth.clearNotice,
  };
}
