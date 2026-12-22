import { useEffect, useRef } from 'react';
import { Alert } from 'react-native';
import { FAREWELL_NOTICE } from '@/session/notices';
import {
  selectSessionNotice,
  useAuthSession,
  useSession,
} from '@/session/SessionProvider';

/** 세션이 끝난 이유(복원 실패·서버 거부·탈퇴)를 로그인 화면에서 한 번 알린다. */
export function useSessionNoticeAlert() {
  const sessionNotice = useSession(selectSessionNotice);
  const auth = useAuthSession();
  const shown = useRef(false);
  useEffect(() => {
    if (!sessionNotice || shown.current) return;
    shown.current = true;
    Alert.alert(
      sessionNotice === FAREWELL_NOTICE ? '탈퇴 완료' : '로그인 필요',
      sessionNotice,
    );
    auth.clearNotice();
  }, [sessionNotice, auth]);
}
