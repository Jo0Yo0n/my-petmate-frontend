import { useRef } from 'react';
import type { TextInput } from 'react-native';
import { FormField } from '@/components/FormScroll';
import { TextField } from '@/components/TextField';
import { NICKNAME_HELP } from '@/domain/guardian/validation';
import type { SignupErrors, SignupForm } from '../signupForm';
import { PasswordRules } from './PasswordRules';

// iOS의 강력한 암호 제안은 Expo Go에서 암호를 만들지 못하고, 닫으면 입력이 지워진다.
// 배포 빌드와 associated domains를 갖추면 "new-password"로 되돌린다.
const passwordInput = {
  autoCapitalize: 'none',
  autoCorrect: false,
  autoComplete: 'off',
  textContentType: 'oneTimeCode',
  secureTextEntry: true,
  maxLength: 72,
} as const;

// 키보드의 다음 키로 칸을 옮기는 동안 키보드를 내리지 않는다.
const toNext = { returnKeyType: 'next', submitBehavior: 'submit' } as const;

/** 가입 폼의 계정 정보(닉네임·이메일·비밀번호·비밀번호 확인) */
export function AccountFields({
  form,
  update,
  errors,
  onSubmit,
}: {
  form: SignupForm;
  update: (patch: Partial<SignupForm>) => void;
  errors: SignupErrors;
  onSubmit: () => void;
}) {
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmationRef = useRef<TextInput>(null);
  return (
    <>
      <FormField invalid={Boolean(errors.nickname)}>
        <TextField
          label="닉네임"
          value={form.nickname}
          onChangeText={(nickname) => update({ nickname })}
          maxLength={20}
          autoComplete="nickname"
          placeholder="예: 보리네"
          help={NICKNAME_HELP}
          error={errors.nickname}
          {...toNext}
          onSubmitEditing={() => emailRef.current?.focus()}
        />
      </FormField>
      <FormField invalid={Boolean(errors.email)}>
        <TextField
          ref={emailRef}
          label="이메일"
          value={form.email}
          onChangeText={(email) => update({ email })}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          placeholder="name@example.com"
          error={errors.email}
          {...toNext}
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
      </FormField>
      <FormField invalid={Boolean(errors.password)}>
        <TextField
          ref={passwordRef}
          label="비밀번호"
          value={form.password}
          onChangeText={(password) => update({ password })}
          {...passwordInput}
          accessibilityHint={errors.password}
          invalid={Boolean(errors.password)}
          {...toNext}
          onSubmitEditing={() => confirmationRef.current?.focus()}
        />
        <PasswordRules password={form.password} error={errors.password} />
      </FormField>
      <FormField invalid={Boolean(errors.confirmation)}>
        <TextField
          ref={confirmationRef}
          label="비밀번호 확인"
          value={form.confirmation}
          onChangeText={(confirmation) => update({ confirmation })}
          {...passwordInput}
          error={errors.confirmation}
          returnKeyType="done"
          onSubmitEditing={onSubmit}
        />
      </FormField>
    </>
  );
}
