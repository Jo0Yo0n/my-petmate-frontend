import { useEffect, useRef, useState } from 'react';
import { Redirect, router } from 'expo-router';
import {
  Alert,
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
import { Choices } from '@/components/Choices';
import { SectionHeader } from '@/components/SectionHeader';
import { ActivityFields } from '@/features/guardian/components/ActivityFields';
import type { Activity } from '@/domain/guardian/types';
import { AuthSwitch } from '@/features/auth/components/AuthSwitch';
import { PrimaryButton } from '@/components/PrimaryButton';
import { TextField } from '@/components/TextField';
import { Spinner } from '@/components/Spinner';
import type { components } from '@/api/openapi';
import { useSession } from '@/session/SessionProvider';
import {
  normalizeEmail,
  validateEmail,
  validateSignupPassword,
} from '@/features/auth/credentials';
import { validateNickname } from '@/domain/guardian/validation';

type ProfileType = 'individual' | 'couple' | 'family';
type Gender = 'female' | 'male';
type DiscoveryStatus = 'searching' | 'paused';
type SignupRequest = components['schemas']['SignupRequest'];
type FieldError = components['schemas']['FieldError'];
type Errors = Partial<
  Record<
    | 'nickname'
    | 'email'
    | 'password'
    | 'confirmation'
    | 'profileType'
    | 'gender'
    | 'discoveryStatus'
    | 'regions'
    | 'slots',
    string
  >
>;

const serverFields: Partial<Record<string, keyof Errors>> = {
  nickname: 'nickname',
  email: 'email',
  password: 'password',
  profileType: 'profileType',
  gender: 'gender',
  discoveryStatus: 'discoveryStatus',
  activityRegionIds: 'regions',
  availableTimeSlots: 'slots',
};

const fallback = '가입하지 못했어요. 잠시 후 다시 시도해 주세요.';

export default function SignupScreen() {
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [profileType, setProfileType] = useState<ProfileType>();
  const [gender, setGender] = useState<Gender>();
  const [discoveryStatus, setDiscoveryStatus] = useState<DiscoveryStatus>();
  const [activity, setActivity] = useState<Activity>({
    regions: [],
    slots: [],
  });
  const [errors, setErrors] = useState<Errors>({});
  const { guardian, signup } = useSession();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const goToLogin = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/login');
  };

  if (guardian) return <Redirect href="/profile" />;

  // 서버 필드 이름은 "activityRegionIds[0]"처럼 올 수 있어 앞부분만 본다.
  function showServerErrors(fieldErrors: FieldError[]) {
    const next: Errors = {};
    for (const { field, reason } of fieldErrors) {
      const key = serverFields[field.split(/[[.]/)[0]];
      if (key) next[key] = reason;
    }
    setErrors(next);
    // 폼이 길어 입력 아래 문구가 안 보일 수 있다. 알림에도 이유를 적는다.
    Alert.alert(
      '회원가입 실패',
      [...new Set(fieldErrors.map(({ reason }) => reason))].join('\n'),
    );
  }

  async function send(request: SignupRequest, signal: AbortSignal) {
    const outcome = await signup(request, signal);
    if (signal.aborted) return;
    if (outcome.kind === 'rejected') showServerErrors(outcome.fieldErrors);
    if (outcome.kind === 'not-stored')
      Alert.alert('가입 완료', '계정은 만들어졌어요. 로그인해 주세요.', [
        { text: '확인', onPress: goToLogin },
      ]);
    if (outcome.kind === 'unclear')
      Alert.alert(
        '가입 결과를 확인하지 못했어요',
        '계정이 만들어졌을 수 있어요. 로그인해서 확인해 주세요.',
        [{ text: '확인', onPress: goToLogin }],
      );
    if (outcome.kind === 'failed') Alert.alert('회원가입 실패', fallback);
    if (outcome.kind === 'invalid-request')
      Alert.alert('회원가입 실패', '앱 문제로 가입할 수 없어요.');
  }

  const paused = discoveryStatus === 'paused';
  const mismatch =
    password !== confirmation ? '비밀번호가 일치하지 않아요.' : undefined;

  async function submit() {
    if (pending.current) return;
    const next: Errors = {
      nickname: validateNickname(nickname),
      email: validateEmail(email),
      password: validateSignupPassword(password),
      confirmation: !confirmation
        ? '비밀번호를 한 번 더 입력해 주세요.'
        : mismatch,
      profileType: profileType ? undefined : '보호자 유형을 선택해 주세요.',
      gender:
        profileType === 'individual' && !gender
          ? '성별을 선택해 주세요.'
          : undefined,
      discoveryStatus: discoveryStatus
        ? undefined
        : '메이트 찾기 상태를 선택해 주세요.',
      regions:
        paused || activity.regions.length
          ? undefined
          : '활동 지역을 1곳 이상 선택해 주세요.',
      slots:
        paused || activity.slots.length
          ? undefined
          : '활동 가능한 시간을 1개 이상 추가해 주세요.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    if (!profileType || !discoveryStatus) return;

    const common = {
      nickname,
      email: normalizeEmail(email),
      password,
      discoveryStatus,
      // 쉬는 중이면 화면에 없는 지역·시간을 보내지 않는다. 서버는 생략을 허용한다.
      ...(!paused && {
        activityRegionIds: activity.regions.map((region) => region.id),
        availableTimeSlots: activity.slots,
      }),
    };
    let body: SignupRequest;
    if (profileType === 'individual') {
      if (!gender) return;
      body = { ...common, profileType, gender };
    } else {
      // 커플·가족은 성별을 보내지 않는다.
      body = { ...common, profileType };
    }

    const request = new AbortController();
    pending.current = request;
    setIsSubmitting(true);
    try {
      await send(body, request.signal);
    } catch {
      if (!request.signal.aborted) Alert.alert('회원가입 실패', fallback);
    } finally {
      if (!request.signal.aborted) {
        pending.current = null;
        setPassword('');
        setConfirmation('');
        setIsSubmitting(false);
      }
    }
  }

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
          <TextField
            variant="signup"
            label="닉네임"
            value={nickname}
            onChangeText={setNickname}
            maxLength={20}
            autoComplete="nickname"
            placeholder="닉네임을 입력해 주세요"
            error={errors.nickname}
          />
          <TextField
            variant="signup"
            label="이메일"
            value={email}
            onChangeText={setEmail}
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
            value={password}
            onChangeText={setPassword}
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
            8~72자 · 영문 대문자·소문자·숫자·특수문자(! @ # $ % ^ & *) 포함 ·
            공백 불가
          </Text>
          <TextField
            variant="signup"
            label="비밀번호 확인"
            value={confirmation}
            onChangeText={setConfirmation}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="oneTimeCode"
            secureTextEntry
            maxLength={72}
            placeholder="비밀번호를 한 번 더 입력해 주세요"
            // 입력하는 동안 바로 비교한다. 비어 있으면 제출 때의 안내를 보여 준다.
            error={confirmation ? mismatch : errors.confirmation}
            returnKeyType="done"
            onSubmitEditing={submit}
          />
          <SectionHeader
            number="02"
            title="보호자 유형"
            description="현재 보호자 유형을 선택해 주세요."
          />
          <Choices<ProfileType>
            label="보호자 유형"
            options={[
              ['individual', '개인', 'user', '개인 보호자'],
              ['couple', '커플', 'users', '커플 보호자'],
              ['family', '가족', 'house', '가족 보호자'],
            ]}
            value={profileType}
            onChange={setProfileType}
            error={errors.profileType}
          />
          {profileType === 'individual' ? (
            <View style={styles.gender}>
              <Text style={styles.genderLabel}>성별</Text>
              <Choices<Gender>
                label="성별"
                layout="gender"
                options={[
                  ['female', '여성'],
                  ['male', '남성'],
                ]}
                value={gender}
                onChange={setGender}
                error={errors.gender}
              />
              <View style={styles.genderNote}>
                <DesignIcon name="leaf" size={18} color="#566341" />
                <Text style={styles.noteCopy}>
                  한 번 설정한 성별은 바꿀 수 없어요.
                </Text>
              </View>
            </View>
          ) : null}
          <SectionHeader
            number="03"
            title="메이트 찾기 상태"
            description="가입 후 내 정보에서 변경할 수 있어요."
          />
          <Choices<DiscoveryStatus>
            label="메이트 찾기 상태"
            layout="discovery"
            options={[
              ['searching', '찾는 중', 'sun', '추천과 새로운 관심 보내기'],
              ['paused', '쉬는 중', 'moon', '기존 관심·대화·약속은 유지'],
            ]}
            value={discoveryStatus}
            onChange={setDiscoveryStatus}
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
                value={activity}
                onChange={setActivity}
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
  description: {
    color: '#6C6457',
    fontSize: 15,
    lineHeight: 24.75,
    marginBottom: 0,
  },
  passwordHint: {
    color: '#6C6457',
    fontSize: 13,
    lineHeight: 22,
    marginTop: 10,
  },
  gender: { marginTop: 24 },
  genderLabel: {
    color: '#332E24',
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '600',
  },
  genderNote: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 2,
    paddingBottom: 6,
  },
  note: { flexDirection: 'row', gap: 10, paddingVertical: 16 },
  noteCopy: { flex: 1, color: '#6C6457', fontSize: 13, lineHeight: 22 },
});
