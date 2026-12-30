import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard } from 'react-native';
import { useToast } from '@/components/Toast';
import { errorsAfter } from '@/domain/guardian/formErrors';
import { toFormErrors } from '@/domain/guardian/fieldErrors';
import { hasErrors } from '@/domain/guardian/validation';
import { PASSWORD_MISMATCH } from './credentials';
import type { SignupOutcome } from './signup';
import {
  emptySignupForm,
  lastStep,
  stepErrors,
  toSignupRequest,
  type SignupErrors,
  type SignupForm,
  type SignupStep,
} from './signupForm';
import { useConsent } from './useConsent';
import { useSignup } from './useSignup';

const PASSWORD_AGAIN = '비밀번호를 다시 입력해 주세요.';

export function goToLogin() {
  if (router.canGoBack()) router.back();
  else router.replace('/login');
}

/** 가입 폼의 단계, 입력, 검사, 제출을 맡는다. page는 이 값으로 그리기만 한다. */
export function useSignupForm() {
  const [form, setForm] = useState<SignupForm>(emptySignupForm);
  const [errors, setErrors] = useState<SignupErrors>({});
  const [step, setStep] = useState<SignupStep>(1);
  const [attempt, setAttempt] = useState(0);
  const consent = useConsent(() => setStep(2));
  const [isUnclear, setIsUnclear] = useState(false);
  const { submit: send, isPending } = useSignup();
  const toast = useToast();
  const total = lastStep(form);

  function update(patch: Partial<SignupForm>) {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => errorsAfter(current, patch, form.activity));
  }

  /** 비밀번호는 요청이 끝나면 지우므로 어떤 실패든 첫 단계에서 다시 받는다. */
  function askPasswordAgain(fieldErrors: SignupErrors = {}) {
    setErrors({ password: PASSWORD_AGAIN, ...fieldErrors });
    setStep(1);
    setAttempt((count) => count + 1);
  }

  function fail() {
    askPasswordAgain();
    toast.show({
      kind: 'failed',
      text: '가입하지 못했어요. 다시 눌러 주세요.',
    });
  }

  // 'done'이면 세션이 시작되어 보호 화면으로 이동하므로 알리지 않는다.
  function settle(outcome: SignupOutcome) {
    switch (outcome.kind) {
      case 'rejected':
        return askPasswordAgain(toFormErrors(outcome.fieldErrors));
      case 'not-stored':
        goToLogin();
        return toast.show({
          kind: 'done',
          text: '가입했어요. 로그인해 주세요.',
        });
      case 'unclear':
        return setIsUnclear(true);
      case 'failed':
      case 'invalid-request':
        return fail();
    }
  }

  function next() {
    if (isPending) return;
    const found = stepErrors(form, step);
    setErrors((current) => ({ ...current, ...found }));
    if (hasErrors(found)) return setAttempt((count) => count + 1);
    if (step === 1) {
      Keyboard.dismiss();
      return consent.open();
    }
    if (step < total) return setStep((step + 1) as SignupStep);
    const request = toSignupRequest(form);
    if (!request) return;
    Keyboard.dismiss();
    send(request, {
      onSuccess: settle,
      onError: fail,
      // 비밀번호는 요청이 끝나면 화면에 남기지 않는다.
      onSettled: () =>
        setForm((current) => ({ ...current, password: '', confirmation: '' })),
    });
  }

  function back() {
    if (isPending) return;
    if (step === 1) return goToLogin();
    setStep((step - 1) as SignupStep);
  }

  // 비밀번호 확인은 입력하는 동안 바로 비교한다. 비어 있으면 다음을 누를 때의 안내를 보여 준다.
  const confirmationError = form.confirmation
    ? form.password !== form.confirmation
      ? PASSWORD_MISMATCH
      : undefined
    : errors.confirmation;

  return {
    form,
    update,
    errors: { ...errors, confirmation: confirmationError },
    step,
    total,
    attempt,
    next,
    back,
    isSubmitting: isPending,
    consent,
    isUnclear,
    leaveUnclear: () => {
      setIsUnclear(false);
      goToLogin();
    },
  };
}
