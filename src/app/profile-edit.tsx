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
import type { components } from '@/api/openapi';
import { useSession } from '@/session/SessionProvider';
import { validateNickname } from '@/domain/guardian/validation';
import { Choices } from '@/components/Choices';
import { SectionHeader } from '@/components/SectionHeader';
import { DesignIcon } from '@/components/DesignIcon';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ActivityFields } from '@/features/guardian/components/ActivityFields';
import { Spinner } from '@/components/Spinner';
import { TextField } from '@/components/TextField';
import {
  buildUpdateRequest,
  formFromGuardian,
  type DiscoveryStatus,
  type EditForm,
  type Gender,
  type ProfileType,
} from '@/features/guardian/editForm';

type FieldError = components['schemas']['FieldError'];
type Errors = Partial<
  Record<
    | 'nickname'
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
  profileType: 'profileType',
  gender: 'gender',
  discoveryStatus: 'discoveryStatus',
  activityRegionIds: 'regions',
  availableTimeSlots: 'slots',
};

const genders: Gender[] = ['female', 'male'];

export default function ProfileEditScreen() {
  const { guardian, loadGuardian, updateProfile } = useSession();
  // 처음 값은 서버의 /me 값이다. 이후 편집은 이 화면의 로컬 상태이며 저장 전에는 서버에 보내지 않는다.
  const [form, setForm] = useState<EditForm | undefined>(() =>
    guardian ? formFromGuardian(guardian) : undefined,
  );
  const [errors, setErrors] = useState<Errors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pending = useRef<AbortController | null>(null);
  // 저장 결과를 확인하지 못한 적이 있으면 화면을 떠날 때 내 정보를 다시 조회한다.
  const needsRefresh = useRef(false);
  const isSaved = useRef(false);
  const hasGuardian = useRef(!!guardian);
  useEffect(() => {
    hasGuardian.current = !!guardian;
  }, [guardian]);
  useEffect(
    () => () => {
      // 취소 버튼뿐 아니라 스와이프로 나가도 실행되도록 화면이 사라질 때 처리한다.
      // 저장 중에 나가면 응답을 버리므로 저장됐는지 알 수 없다. 이때도 다시 조회한다.
      // 열려 있는 내 정보 화면은 스스로 다시 조회하지 않는다.
      if (pending.current && !isSaved.current) needsRefresh.current = true;
      pending.current?.abort();
      if (needsRefresh.current) {
        loadGuardian(new AbortController().signal).catch(() => {});
      }
    },
    [loadGuardian],
  );

  if (!guardian || !form) return <Redirect href="/login" />;

  const saved = guardian.gender;
  const individual = form.profileType === 'individual';
  const searching = form.discoveryStatus === 'searching';

  function update(patch: Partial<EditForm>) {
    setForm((current) => (current ? { ...current, ...patch } : current));
  }

  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  }

  function showServerErrors(fieldErrors: FieldError[]) {
    const next: Errors = {};
    for (const { field, reason } of fieldErrors) {
      const key = serverFields[field.split(/[[.]/)[0]];
      if (key) next[key] = reason;
    }
    setErrors(next);
    Alert.alert(
      '저장하지 못했어요',
      [...new Set(fieldErrors.map(({ reason }) => reason))].join('\n'),
    );
  }

  async function send(
    request: NonNullable<ReturnType<typeof buildUpdateRequest>>,
    signal: AbortSignal,
  ) {
    const outcome = await updateProfile(request, signal);
    if (signal.aborted) return;
    if (outcome.kind === 'saved') {
      // 성공 응답이 이미 서버 값이므로 다시 조회하지 않는다.
      needsRefresh.current = false;
      isSaved.current = true;
      return leave();
    }
    if (outcome.kind === 'rejected')
      return showServerErrors(outcome.fieldErrors);
    if (outcome.kind === 'conflict') {
      // 다른 곳에서 성별이 먼저 저장됐다. 서버 값을 다시 받고 자동으로 덮어쓰지 않는다.
      update({ chosenGender: undefined });
      const loaded = await loadGuardian(signal).catch(() => false);
      if (signal.aborted) return;
      if (loaded) {
        Alert.alert(
          '성별이 이미 저장되어 있어요',
          '저장된 성별을 불러올게요. 확인하고 다시 저장해 주세요.',
        );
        return;
      }
      // 세션이 끝났으면 로그인 화면이 안내하므로 여기서는 겹쳐 알리지 않는다.
      if (!hasGuardian.current) return;
      needsRefresh.current = true;
      Alert.alert(
        '성별이 이미 저장되어 있어요',
        '저장된 성별을 불러오지 못했어요. 내 정보에서 확인해 주세요.',
      );
      return;
    }
    if (outcome.kind === 'failed') {
      needsRefresh.current = true;
      Alert.alert('저장하지 못했어요', '잠시 후 다시 시도해 주세요.');
    }
    // 'session-ended'는 로그인 화면이 안내한다.
  }

  async function submit() {
    if (pending.current || !guardian || !form) return;
    const next: Errors = {
      nickname: validateNickname(form.nickname),
      gender:
        individual && !saved && !form.chosenGender
          ? '성별을 선택해 주세요.'
          : undefined,
      regions:
        !searching || form.activity.regions.length
          ? undefined
          : '활동 지역을 1곳 이상 선택해 주세요.',
      slots:
        !searching || form.activity.slots.length
          ? undefined
          : '활동 가능한 시간을 1개 이상 추가해 주세요.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const body = buildUpdateRequest(form, guardian);
    if (!body) return;

    const request = new AbortController();
    pending.current = request;
    setIsSubmitting(true);
    try {
      await send(body, request.signal);
    } catch {
      if (!request.signal.aborted) {
        needsRefresh.current = true;
        Alert.alert('저장하지 못했어요', '잠시 후 다시 시도해 주세요.');
      }
    } finally {
      if (!request.signal.aborted) {
        pending.current = null;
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="뒤로가기"
            onPress={leave}
            disabled={isSubmitting}
            style={styles.back}
          >
            <DesignIcon name="arrow-left" size={20} color="#6C6457" />
            <Text style={styles.backText}>뒤로가기</Text>
          </Pressable>
          <Text accessibilityRole="header" style={styles.title}>
            내 정보 수정
          </Text>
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
          <SectionHeader
            number="01"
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
            value={form.profileType}
            onChange={(profileType) => update({ profileType })}
            error={errors.profileType}
          />
          {individual ? (
            <View style={styles.gender}>
              <Text style={styles.genderLabel}>성별</Text>
              <Choices<Gender>
                label="성별"
                layout="gender"
                options={[
                  ['female', '여성'],
                  ['male', '남성'],
                ]}
                value={saved ?? form.chosenGender}
                onChange={(chosenGender) => update({ chosenGender })}
                // 저장된 성별은 바꿀 수 없다. 고른 값만 활성으로 보인다.
                disabledKeys={saved ? genders.filter((g) => g !== saved) : []}
                error={errors.gender}
              />
              {!saved && (
                <View style={styles.note}>
                  <DesignIcon name="leaf" size={18} color="#566341" />
                  <Text style={styles.noteCopy}>
                    한 번 설정한 성별은 바꿀 수 없어요.
                  </Text>
                </View>
              )}
            </View>
          ) : null}
          <SectionHeader
            number="02"
            title="메이트 찾기 상태"
            description="언제든 다시 바꿀 수 있어요."
          />
          <Choices<DiscoveryStatus>
            label="메이트 찾기 상태"
            layout="discovery"
            options={[
              ['searching', '찾는 중', 'sun', '추천과 새로운 관심 보내기'],
              ['paused', '쉬는 중', 'moon', '기존 관심·대화·약속은 유지'],
            ]}
            value={form.discoveryStatus}
            onChange={(discoveryStatus) => update({ discoveryStatus })}
            error={errors.discoveryStatus}
          />
          {searching && (
            <>
              <SectionHeader
                number="03"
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
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="취소"
              onPress={leave}
              disabled={isSubmitting}
              style={[styles.cancel, isSubmitting && styles.cancelDisabled]}
            >
              <Text style={styles.cancelText}>취소</Text>
            </Pressable>
            <View style={styles.save}>
              <PrimaryButton
                label="저장"
                onPress={submit}
                disabled={isSubmitting}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      {isSubmitting ? <Spinner label="저장 중이에요" /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF8F2' },
  content: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 32 },
  back: {
    minHeight: 44,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    marginBottom: 16,
  },
  backText: { color: '#6C6457', fontSize: 13 },
  title: {
    color: '#332E24',
    fontSize: 30,
    lineHeight: 38.4,
    fontWeight: '700',
    letterSpacing: -1,
    marginBottom: 12,
  },
  gender: { marginTop: 24 },
  genderLabel: {
    color: '#332E24',
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '600',
  },
  note: { flexDirection: 'row', gap: 10, paddingTop: 2, paddingBottom: 6 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 24 },
  cancel: {
    flex: 1,
    minHeight: 44,
    marginTop: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D9D2C3',
    backgroundColor: '#FFFDF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelDisabled: { opacity: 0.5 },
  cancelText: { color: '#332E24', fontSize: 14, fontWeight: '600' },
  save: { flex: 1 },
  noteCopy: { flex: 1, color: '#6C6457', fontSize: 13, lineHeight: 22 },
});
