import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { FieldMessage } from '@/components/FieldMessage';
import { TextButton } from '@/components/TextButton';
import { TextField } from '@/components/TextField';
import { PanelField, PhotoPanel } from '@/features/auth/components/PhotoPanel';
import { useLoginForm } from '@/features/auth/useLoginForm';
import { colors, space, type } from '@/lib/theme';

export default function LoginScreen() {
  const login = useLoginForm();
  return (
    <PhotoPanel>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>
          오늘도 같이 걸을까요?
        </Text>
        <FieldMessage error={login.accountError} />
      </View>
      <PanelField>
        <TextField
          label="이메일"
          placeholder="name@example.com"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          keyboardType="email-address"
          value={login.form.email}
          onChangeText={login.updateEmail}
          error={login.errors.email}
        />
      </PanelField>
      <PanelField>
        <TextField
          label="비밀번호"
          autoCapitalize="none"
          autoComplete="current-password"
          secureTextEntry
          returnKeyType="done"
          value={login.form.password}
          onChangeText={login.updatePassword}
          onSubmitEditing={login.submit}
          error={login.errors.password}
        />
      </PanelField>
      <Button
        label="로그인"
        busyLabel={login.isSubmitting ? '로그인하는 중' : undefined}
        onPress={login.submit}
      />
      <View style={styles.join}>
        <Text style={styles.quiet}>처음이신가요?</Text>
        <TextButton label="회원가입" onPress={() => router.push('/signup')} />
      </View>
    </PhotoPanel>
  );
}

const styles = StyleSheet.create({
  heading: { marginBottom: space.l },
  title: { ...type.title, color: colors.text },
  join: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: space.m,
    marginTop: space.s,
  },
  quiet: { ...type.label, color: colors.textSub },
});
