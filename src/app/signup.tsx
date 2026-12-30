import { Redirect, router, Stack, useIsFocused } from 'expo-router';
import { KeyboardAvoidingView, Platform, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { AlertDialog } from '@/components/Dialog';
import { FixedFooter } from '@/components/FixedFooter';
import { FormField, FormScroll } from '@/components/FormScroll';
import { StepHeader } from '@/components/StepHeader';
import { StepPager } from '@/components/StepPager';
import { AccountFields } from '@/features/auth/components/AccountFields';
import { ConsentSheet } from '@/features/auth/components/ConsentSheet';
import { useSignupForm } from '@/features/auth/useSignupForm';
import { DiscoveryStatusField } from '@/features/guardian/components/DiscoveryStatusField';
import { GenderField } from '@/features/guardian/components/GenderField';
import { ProfileTypeField } from '@/features/guardian/components/ProfileTypeField';
import { RegionPicker } from '@/features/guardian/components/region-picker/RegionPicker';
import { WalkTimePicker } from '@/features/guardian/components/WalkTimePicker';
import { colors, type } from '@/lib/theme';
import { selectIsAuthenticated, useSession } from '@/session/SessionProvider';

const titles = [
  '계정부터 만들까요?',
  '누구와 산책하나요?',
  '어느 동네에서 산책하나요?',
  '언제 산책하나요?',
];

export default function SignupScreen() {
  const isAuthenticated = useSession(selectIsAuthenticated);
  const signup = useSignupForm();
  const isFocused = useIsFocused();
  if (isAuthenticated) return <Redirect href="/profile" />;

  const { form, update, errors, step, total, isSubmitting } = signup;
  const { activity } = form;
  const fields = [
    <AccountFields
      key="account"
      form={form}
      update={update}
      errors={errors}
      onSubmit={signup.next}
    />,
    <WalkerFields key="walker" {...{ form, update, errors }} />,
    <FormField key="regions" invalid={Boolean(errors.regions)}>
      <RegionPicker
        value={activity.regions}
        onChange={(regions) => update({ activity: { ...activity, regions } })}
        error={errors.regions}
      />
    </FormField>,
    <FormField key="slots" invalid={Boolean(errors.slots)}>
      <WalkTimePicker
        value={activity.slots}
        onChange={(slots) => update({ activity: { ...activity, slots } })}
        error={errors.slots}
      />
    </FormField>,
  ];

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <Stack.Screen options={{ gestureEnabled: step === 1 }} />
      <StepHeader step={step} total={total} onBack={signup.back} />
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <StepPager step={step}>
          {(shown) => (
            <FormScroll attempt={shown === step ? signup.attempt : 0}>
              <Text accessibilityRole="header" style={styles.title}>
                {titles[shown - 1]}
              </Text>
              {fields[shown - 1]}
            </FormScroll>
          )}
        </StepPager>
        <FixedFooter>
          <Button
            label={step === total ? '가입하기' : '다음'}
            busyLabel={isSubmitting ? '가입하는 중' : undefined}
            onPress={signup.next}
          />
        </FixedFooter>
      </KeyboardAvoidingView>
      {/* 시트는 새 화면 위에 남으므로 약관을 보는 동안에는 내린다. */}
      <ConsentSheet
        {...signup.consent}
        visible={signup.consent.isOpen && isFocused}
        onRead={(doc) => router.push(`/legal/${doc}`)}
      />
      <AlertDialog
        visible={signup.isUnclear}
        title="가입 결과를 확인하지 못했어요"
        text="로그인해서 확인해 주세요."
        label="로그인하기"
        onPress={signup.leaveUnclear}
      />
    </SafeAreaView>
  );
}

type WalkerFieldsProps = Pick<
  ReturnType<typeof useSignupForm>,
  'form' | 'update' | 'errors'
>;

function WalkerFields({ form, update, errors }: WalkerFieldsProps) {
  return (
    <>
      <FormField invalid={Boolean(errors.profileType)}>
        <ProfileTypeField
          value={form.profileType}
          gender={form.gender}
          onChange={(profileType) => update({ profileType })}
          error={errors.profileType}
        />
      </FormField>
      {form.profileType === 'individual' ? (
        <FormField invalid={Boolean(errors.gender)}>
          <GenderField
            value={form.gender}
            onChange={(gender) => update({ gender })}
            error={errors.gender}
          />
        </FormField>
      ) : null}
      <FormField invalid={Boolean(errors.discoveryStatus)}>
        <DiscoveryStatusField
          value={form.discoveryStatus}
          onChange={(discoveryStatus) => update({ discoveryStatus })}
          error={errors.discoveryStatus}
        />
      </FormField>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  title: { ...type.title, color: colors.text },
});
