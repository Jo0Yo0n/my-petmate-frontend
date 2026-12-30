import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';
import { useToast } from '@/components/Toast';
import { sessionNoticeOf } from '@/session/notices';
import {
  selectSessionNotice,
  useAuthSession,
  useSession,
} from '@/session/SessionProvider';
import {
  normalizeEmail,
  validateEmail,
  validateLoginPassword,
} from './credentials';
import type { LoginFailure } from './login';
import { useLogin } from './useLogin';

const accountMessages: Partial<Record<string, string>> = {
  restricted: '이용이 정지된 계정이라 로그인할 수 없어요.',
  withdrawn: '탈퇴한 계정이라 로그인할 수 없어요.',
};

/** 로그인 폼의 입력, 검사, 제출과 로그인 화면에서 알릴 일을 맡는다. */
export function useLoginForm() {
  const auth = useAuthSession();
  const toast = useToast();
  const notice = useSession(selectSessionNotice);
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {},
  );
  const [failure, setFailure] = useState<LoginFailure>();
  const { submit: login, isPending } = useLogin();

  // 세션이 끝난 이유 가운데 짧은 알림은 한 번 띄우고 지운다.
  // 로그인할 수 없는 계정이라는 안내는 다시 로그인을 누를 때까지 남긴다.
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

  function updateEmail(email: string) {
    setForm((current) => ({ ...current, email }));
    if (errors.email) setErrors({ ...errors, email: validateEmail(email) });
  }

  function updatePassword(password: string) {
    setForm((current) => ({ ...current, password }));
    if (errors.password)
      setErrors({ ...errors, password: validateLoginPassword(password) });
  }

  function fail(reason: LoginFailure) {
    if (reason === 'credentials')
      return setErrors({ password: '이메일이나 비밀번호가 맞지 않아요.' });
    if (accountMessages[reason]) return setFailure(reason);
    toast.show({
      kind: 'failed',
      text:
        reason === 'not-stored'
          ? '로그인 정보를 저장하지 못했어요. 다시 로그인해 주세요.'
          : '로그인하지 못했어요. 다시 시도해 주세요.',
    });
  }

  function submit() {
    const found = {
      email: validateEmail(form.email),
      password: validateLoginPassword(form.password),
    };
    setErrors(found);
    if (found.email || found.password) return;
    Keyboard.dismiss();
    setFailure(undefined);
    auth.clearNotice();
    login(
      { email: normalizeEmail(form.email), password: form.password },
      {
        onSuccess: (outcome) => {
          if (outcome.kind === 'failed') fail(outcome.reason);
        },
        onError: () => fail('failed'),
        // 비밀번호는 요청이 끝나면 화면에 남기지 않는다.
        onSettled: () => setForm((current) => ({ ...current, password: '' })),
      },
    );
  }

  return {
    form,
    updateEmail,
    updatePassword,
    errors,
    accountError: accountMessages[failure ?? notice ?? ''],
    submit,
    isSubmitting: isPending,
  };
}
