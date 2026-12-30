import { useEffect, useState } from 'react';
import { AlertDialog } from '@/components/Dialog';
import { DogArt } from '@/components/DogArt';
import { motion } from '@/lib/theme';
import {
  selectSessionNotice,
  useAuthSession,
  useSession,
} from '@/session/SessionProvider';

/** 보던 중에 로그인이 풀리면 화면 위에 띄운다. 버튼을 누르면 로그인으로 간다. */
export function SessionEndedDialog() {
  const auth = useAuthSession();
  const isEnded = useSession(selectSessionNotice) === 'relogin';
  const [isClear, setIsClear] = useState(false);
  // iOS는 창 두 개를 겹쳐 띄우지 못한다. 열려 있던 창이 사라진 뒤에 연다.
  useEffect(() => {
    if (!isEnded) return;
    const timer = setTimeout(() => setIsClear(true), motion.fade);
    return () => {
      clearTimeout(timer);
      setIsClear(false);
    };
  }, [isEnded]);
  return (
    <AlertDialog
      visible={isEnded && isClear}
      picture={<DogArt />}
      title="다시 로그인해 주세요"
      text="로그인이 풀렸어요."
      label="로그인하기"
      onPress={auth.clearNotice}
    />
  );
}
