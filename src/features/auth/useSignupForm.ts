import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { reasonsOf, toFormErrors } from '@/domain/guardian/fieldErrors';
import { hasErrors } from '@/domain/guardian/validation';
import type { SignupOutcome } from './signup';
import {
  emptySignupForm,
  toSignupRequest,
  validateSignupForm,
  type SignupErrors,
  type SignupForm,
} from './signupForm';
import { useSignup } from './useSignup';

const FALLBACK = '가입하지 못했어요. 잠시 후 다시 시도해 주세요.';

export function goToLogin() {
  if (router.canGoBack()) router.back();
  else router.replace('/login');
}

// 가입 결과를 알린다. 'done'이면 세션이 시작되어 보호 화면으로 이동하므로 알리지 않는다.
function announce(
  outcome: SignupOutcome,
  showFieldErrors: (errors: SignupErrors) => void,
) {
  switch (outcome.kind) {
    case 'rejected':
      showFieldErrors(toFormErrors(outcome.fieldErrors));
      return Alert.alert('회원가입 실패', reasonsOf(outcome.fieldErrors));
    case 'not-stored':
      return Alert.alert('가입 완료', '계정은 만들어졌어요. 로그인해 주세요.', [
        { text: '확인', onPress: goToLogin },
      ]);
    case 'unclear':
      return Alert.alert(
        '가입 결과를 확인하지 못했어요',
        '계정이 만들어졌을 수 있어요. 로그인해서 확인해 주세요.',
        [{ text: '확인', onPress: goToLogin }],
      );
    case 'failed':
      return Alert.alert('회원가입 실패', FALLBACK);
    case 'invalid-request':
      return Alert.alert('회원가입 실패', '앱 문제로 가입할 수 없어요.');
  }
}

/** 가입 폼의 입력·검사·제출을 맡는다. page는 이 값으로 그리기만 한다. */
export function useSignupForm() {
  const [form, setForm] = useState<SignupForm>(emptySignupForm);
  const [errors, setErrors] = useState<SignupErrors>({});
  const { submit: send, isPending } = useSignup();

  function update(patch: Partial<SignupForm>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function submit() {
    const next = validateSignupForm(form);
    setErrors(next);
    const request = toSignupRequest(form);
    if (hasErrors(next) || !request) return;
    send(request, {
      onSuccess: (outcome) => announce(outcome, setErrors),
      onError: () => Alert.alert('회원가입 실패', FALLBACK),
      // 비밀번호는 요청이 끝나면 화면에 남기지 않는다.
      onSettled: () => update({ password: '', confirmation: '' }),
    });
  }

  // 비밀번호 확인은 입력하는 동안 바로 비교한다. 비어 있으면 제출 때의 안내를 보여 준다.
  const confirmationError = form.confirmation
    ? form.password !== form.confirmation
      ? '비밀번호가 일치하지 않아요.'
      : undefined
    : errors.confirmation;

  return {
    form,
    update,
    errors,
    confirmationError,
    submit,
    isSubmitting: isPending,
  };
}
