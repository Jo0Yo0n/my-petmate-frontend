import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Spinner } from '@/components/Spinner';
import { TextField } from '@/components/TextField';
import { AuthHeading } from '@/features/auth/components/AuthHeading';
import { AuthSwitch } from '@/features/auth/components/AuthSwitch';
import { BrandWordmark } from '@/features/auth/components/BrandWordmark';
import {
  normalizeEmail,
  validateEmail,
  validateLoginPassword,
} from '@/features/auth/credentials';
import { LOGIN_FALLBACK } from '@/features/auth/login';
import { useLogin } from '@/features/auth/useLogin';
import { useSessionNoticeAlert } from '@/features/auth/useSessionNoticeAlert';
import { selectIsAuthenticated, useSession } from '@/session/SessionProvider';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {},
  );
  const isAuthenticated = useSession(selectIsAuthenticated);
  const { submit: login, isPending: isSubmitting } = useLogin();
  useSessionNoticeAlert();

  if (isAuthenticated) return <Redirect href="/profile" />;

  function submit() {
    const next = {
      email: validateEmail(email),
      password: validateLoginPassword(password),
    };
    setErrors(next);
    if (next.email || next.password) return;
    login(
      { email: normalizeEmail(email), password },
      {
        onSuccess: (outcome) => {
          if (outcome.kind === 'failed')
            Alert.alert('로그인 실패', outcome.message);
        },
        onError: () => Alert.alert('로그인 실패', LOGIN_FALLBACK),
        // 비밀번호는 요청이 끝나면 화면에 남기지 않는다.
        onSettled: () => setPassword(''),
      },
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <BrandWordmark />

          <Image
            source={require('../../docs/design-assets/editable-wireframes/assets/login-dog.png')}
            style={styles.photo}
            resizeMode="cover"
            accessible
            accessibilityLabel="하네스를 착용하고 공원에서 산책하는 반려견"
          />

          <AuthHeading
            title="어서오세요!"
            description="이메일과 비밀번호를 입력해 주세요."
          />

          <TextField
            label="이메일"
            autoCapitalize="none"
            autoComplete="username"
            keyboardType="email-address"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              if (errors.email) {
                setErrors((current) => ({
                  ...current,
                  email: validateEmail(value),
                }));
              }
            }}
            placeholder="이메일 주소를 입력해 주세요"
            error={errors.email}
          />
          <TextField
            label="비밀번호"
            autoCapitalize="none"
            autoComplete="current-password"
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              if (errors.password) {
                setErrors((current) => ({
                  ...current,
                  password: validateLoginPassword(value),
                }));
              }
            }}
            placeholder="비밀번호를 입력해 주세요"
            secureTextEntry
            error={errors.password}
            returnKeyType="done"
            onSubmitEditing={submit}
          />

          <PrimaryButton
            label="로그인"
            onPress={submit}
            disabled={isSubmitting}
          />

          <AuthSwitch
            prompt="처음 오셨나요?"
            label="회원가입 →"
            onPress={() => router.push('/signup')}
          />
        </ScrollView>
      </KeyboardAvoidingView>
      {isSubmitting ? <Spinner label="로그인 중이에요" /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF8F2' },
  content: { paddingHorizontal: 26, paddingTop: 10, paddingBottom: 22 },
  photo: {
    width: '100%',
    height: 200,
    borderTopLeftRadius: 100,
    borderTopRightRadius: 100,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    marginBottom: 29,
  },
});
