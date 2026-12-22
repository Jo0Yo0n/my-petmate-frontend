import { Redirect } from 'expo-router';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DesignIcon } from '@/components/DesignIcon';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SectionHeader } from '@/components/SectionHeader';
import { Spinner } from '@/components/Spinner';
import { AccountFields } from '@/features/auth/components/AccountFields';
import { AuthSwitch } from '@/features/auth/components/AuthSwitch';
import { goToLogin, useSignupForm } from '@/features/auth/useSignupForm';
import { ActivityFields } from '@/features/guardian/components/ActivityFields';
import { DiscoveryStatusField } from '@/features/guardian/components/DiscoveryStatusField';
import { GenderField } from '@/features/guardian/components/GenderField';
import { ProfileTypeField } from '@/features/guardian/components/ProfileTypeField';
import { selectIsAuthenticated, useSession } from '@/session/SessionProvider';

export default function SignupScreen() {
  const isAuthenticated = useSession(selectIsAuthenticated);
  const { form, update, errors, confirmationError, submit, isSubmitting } =
    useSignupForm();

  if (isAuthenticated) return <Redirect href="/profile" />;
  const paused = form.discoveryStatus === 'paused';

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.top}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="← 로그인으로"
              onPress={goToLogin}
              style={styles.back}
            >
              <DesignIcon name="arrow-left" size={20} color="#6C6457" />
              <Text style={styles.backText}>로그인으로</Text>
            </Pressable>
            <View style={styles.brandMark}>
              <DesignIcon name="paw-print" size={25} />
            </View>
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            회원가입
          </Text>
          <SectionHeader
            number="01"
            title="계정 정보"
            description="로그인에 사용할 정보를 입력해 주세요."
          />
          <AccountFields
            form={form}
            update={update}
            errors={errors}
            confirmationError={confirmationError}
            onSubmit={submit}
          />
          <SectionHeader
            number="02"
            title="보호자 유형"
            description="현재 보호자 유형을 선택해 주세요."
          />
          <ProfileTypeField
            value={form.profileType}
            onChange={(profileType) => update({ profileType })}
            error={errors.profileType}
          />
          {form.profileType === 'individual' ? (
            <GenderField
              value={form.gender}
              onChange={(gender) => update({ gender })}
              error={errors.gender}
            />
          ) : null}
          <SectionHeader
            number="03"
            title="메이트 찾기 상태"
            description="가입 후 내 정보에서 변경할 수 있어요."
          />
          <DiscoveryStatusField
            value={form.discoveryStatus}
            onChange={(discoveryStatus) => update({ discoveryStatus })}
            error={errors.discoveryStatus}
          />
          <View style={styles.note}>
            <DesignIcon name="leaf" size={18} color="#566341" />
            <Text style={styles.noteCopy}>
              쉬는 중에도 이전에 받은 관심에 응답하고, 이미 연결된 친구와
              대화·약속을 이어갈 수 있어요.
            </Text>
          </View>
          {!paused && (
            <>
              <SectionHeader
                number="04"
                title="활동 지역과 시간"
                description="자주 걷는 동네와 편한 시간으로 산책 친구를 찾아요."
              />
              <ActivityFields
                value={form.activity}
                onChange={(activity) => update({ activity })}
                errors={{ regions: errors.regions, slots: errors.slots }}
              />
            </>
          )}
          <PrimaryButton
            label="회원가입"
            onPress={submit}
            disabled={isSubmitting}
          />
          <AuthSwitch
            prompt="이미 계정이 있나요?"
            label="로그인"
            onPress={goToLogin}
          />
        </ScrollView>
      </KeyboardAvoidingView>
      {isSubmitting ? <Spinner label="제출 중이에요" /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF8F2' },
  content: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 32 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  back: { minHeight: 44, flexDirection: 'row', gap: 7, alignItems: 'center' },
  backText: { color: '#6C6457', fontSize: 13 },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: '#F2CD70',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-7deg' }],
  },
  title: {
    color: '#332E24',
    fontSize: 30,
    lineHeight: 38.4,
    fontWeight: '700',
    letterSpacing: -1,
    marginBottom: 12,
  },
  note: { flexDirection: 'row', gap: 10, paddingVertical: 16 },
  noteCopy: { flex: 1, color: '#6C6457', fontSize: 13, lineHeight: 22 },
});
