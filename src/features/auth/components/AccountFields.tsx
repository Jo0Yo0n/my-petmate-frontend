import { StyleSheet, Text } from 'react-native';
import { TextField } from '@/components/TextField';
import type { SignupErrors, SignupForm } from '../signupForm';

/** 가입 폼의 계정 정보(닉네임·이메일·비밀번호·비밀번호 확인) */
export function AccountFields({
  form,
  update,
  errors,
  confirmationError,
  onSubmit,
}: {
  form: SignupForm;
  update: (patch: Partial<SignupForm>) => void;
  errors: SignupErrors;
  confirmationError: string | undefined;
  onSubmit: () => void;
}) {
  return (
    <>
      <TextField
        variant="signup"
        label="닉네임"
        value={form.nickname}
        onChangeText={(nickname) => update({ nickname })}
        maxLength={20}
        autoComplete="nickname"
        placeholder="닉네임을 입력해 주세요"
        error={errors.nickname}
      />
      <TextField
        variant="signup"
        label="이메일"
        value={form.email}
        onChangeText={(email) => update({ email })}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        keyboardType="email-address"
        placeholder="이메일 주소"
        error={errors.email}
      />
      <TextField
        variant="signup"
        label="비밀번호"
        value={form.password}
        onChangeText={(password) => update({ password })}
        autoCapitalize="none"
        autoCorrect={false}
        // iOS의 강력한 암호 제안은 Expo Go에서 암호를 만들지 못하고, 닫으면 입력이 지워진다.
        // 배포 빌드와 associated domains를 갖추면 "new-password"로 되돌린다.
        autoComplete="off"
        textContentType="oneTimeCode"
        secureTextEntry
        maxLength={72}
        placeholder="안전한 비밀번호를 입력해 주세요"
        error={errors.password}
      />
      <Text style={styles.passwordHint}>
        8~72자 · 영문 대문자·소문자·숫자·특수문자(! @ # $ % ^ & *) 포함 · 공백
        불가
      </Text>
      <TextField
        variant="signup"
        label="비밀번호 확인"
        value={form.confirmation}
        onChangeText={(confirmation) => update({ confirmation })}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        textContentType="oneTimeCode"
        secureTextEntry
        maxLength={72}
        placeholder="비밀번호를 한 번 더 입력해 주세요"
        error={confirmationError}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
      />
    </>
  );
}

const styles = StyleSheet.create({
  passwordHint: {
    color: '#6C6457',
    fontSize: 13,
    lineHeight: 22,
    marginTop: 10,
  },
});
