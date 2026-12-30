import { StyleSheet, Text, View } from 'react-native';
import { FormField } from '@/components/FormScroll';
import { RowButton } from '@/components/RowButton';
import { TextField } from '@/components/TextField';
import { regionName } from '@/domain/guardian/regionName';
import { walkTimeSummary } from '@/domain/guardian/timeSlots';
import { NICKNAME_HELP } from '@/domain/guardian/validation';
import { colors, space, type, weight } from '@/lib/theme';
import type { useProfileEdit } from '../useProfileEdit';
import { GenderField } from './GenderField';
import { ProfileTypeField } from './ProfileTypeField';

type ProfileEditFieldsProps = Pick<
  ReturnType<typeof useProfileEdit>,
  'form' | 'update' | 'errors' | 'savedGender' | 'openPart'
>;

/** 수정 화면의 첫 화면에 놓는 칸 */
export function ProfileEditFields({
  form,
  update,
  errors,
  savedGender,
  openPart,
}: ProfileEditFieldsProps) {
  const isIndividual = form.profileType === 'individual';
  const { regions, slots } = form.activity;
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
        />
      </FormField>
      <FormField invalid={Boolean(errors.profileType)}>
        <Heading text="누구와 산책하나요?" />
        <ProfileTypeField
          value={form.profileType}
          gender={savedGender ?? form.chosenGender}
          onChange={(profileType) => update({ profileType })}
          error={errors.profileType}
        />
        {isIndividual && savedGender ? (
          <Text style={styles.note}>
            {`성별은 ${savedGender === 'female' ? '여성' : '남성'}으로 저장되어 있고 바꿀 수 없어요.`}
          </Text>
        ) : null}
        {isIndividual ? null : (
          <Text style={styles.note}>상대 보호자에게 보여요.</Text>
        )}
      </FormField>
      {isIndividual && !savedGender ? (
        <FormField invalid={Boolean(errors.gender)}>
          <GenderField
            value={form.chosenGender}
            onChange={(chosenGender) => update({ chosenGender })}
            error={errors.gender}
          />
        </FormField>
      ) : null}
      {form.discoveryStatus === 'searching' ? (
        <FormField invalid={Boolean(errors.regions || errors.slots)}>
          <Heading text="어디서, 언제 산책하나요?" />
          <View style={styles.rows}>
            <RowButton
              label="동네"
              value={regions
                .map((region) => regionName(region, regions))
                .join(', ')}
              error={errors.regions}
              onPress={() => openPart('regions')}
            />
            <RowButton
              label="산책 시간"
              value={walkTimeSummary(slots)}
              error={errors.slots}
              onPress={() => openPart('slots')}
            />
          </View>
        </FormField>
      ) : (
        <Text style={styles.paused}>
          찾기를 켜면 동네와 시간도 바꿀 수 있어요.
        </Text>
      )}
    </>
  );
}

function Heading({ text }: { text: string }) {
  return (
    <Text accessibilityRole="header" style={styles.heading}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  heading: {
    ...type.body,
    fontWeight: weight.bold,
    color: colors.text,
    marginBottom: space.m,
  },
  note: { ...type.label, color: colors.textSub, marginTop: space.s },
  paused: { ...type.label, color: colors.textSub },
  rows: { gap: space.s },
});
