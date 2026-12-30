import { useState } from 'react';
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
import type { Guardian } from '@/api/guardians';
import { DesignIcon } from '@/components/DesignIcon';
import { Button } from '@/components/Button';
import { SectionHeader } from '@/components/SectionHeader';
import { SelectField } from '@/components/SelectField';
import { Spinner } from '@/components/Spinner';
import { TextField } from '@/components/TextField';
import { regionName } from '@/domain/guardian/regionName';
import { useProfileEdit } from '../useProfileEdit';
import { DiscoveryStatusField } from './DiscoveryStatusField';
import { GenderField } from './GenderField';
import { ProfileTypeField } from './ProfileTypeField';
import { RegionPicker } from './region-picker/RegionPicker';
import { WalkTimePicker } from './WalkTimePicker';

/** 내 정보 수정 폼. 서버 값을 받은 뒤에만 그린다. */
export function ProfileEditForm({ guardian }: { guardian: Guardian }) {
  const { form, update, errors, savedGender, submit, leave, isSubmitting } =
    useProfileEdit(guardian);
  const [picking, setPicking] = useState(false);
  const individual = form.profileType === 'individual';
  const searching = form.discoveryStatus === 'searching';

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
          <ProfileTypeField
            value={form.profileType}
            onChange={(profileType) => update({ profileType })}
            error={errors.profileType}
          />
          {individual ? (
            <GenderField
              value={form.chosenGender}
              onChange={(chosenGender) => update({ chosenGender })}
              error={errors.gender}
              saved={savedGender}
            />
          ) : null}
          <SectionHeader
            number="02"
            title="메이트 찾기 상태"
            description="언제든 다시 바꿀 수 있어요."
          />
          <DiscoveryStatusField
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
              <SelectField
                label="동네"
                value={form.activity.regions
                  .map((region) => regionName(region, form.activity.regions))
                  .join(', ')}
                placeholder="골라 주세요"
                error={errors.regions}
                onPress={() => setPicking(!picking)}
              />
              {picking ? (
                <RegionPicker
                  value={form.activity.regions}
                  onChange={(regions) =>
                    update({ activity: { ...form.activity, regions } })
                  }
                />
              ) : null}
              <WalkTimePicker
                value={form.activity.slots}
                onChange={(slots) =>
                  update({ activity: { ...form.activity, slots } })
                }
                error={errors.slots}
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
              <Button label="저장" onPress={submit} disabled={isSubmitting} />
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
});
