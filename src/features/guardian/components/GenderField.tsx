import { StyleSheet, View } from 'react-native';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ChoiceTile } from '@/components/ChoiceTile';
import type { Gender } from '@/domain/guardian/types';

const genders: [Gender, string][] = [
  ['female', '여성'],
  ['male', '남성'],
];

/** 개인 보호자의 성별 선택. 서버는 한 번 저장한 성별을 바꾸지 못하게 한다. */
export function GenderField({
  value,
  onChange,
  error,
}: {
  value: Gender | undefined;
  onChange: (gender: Gender) => void;
  error?: string;
}) {
  return (
    <ChoiceGroup
      label="보호자님의 성별"
      row
      help="상대 보호자에게 보이고, 나중에 바꿀 수 없어요."
      error={error}
    >
      {genders.map(([gender, label]) => (
        <View key={gender} style={styles.half}>
          <ChoiceTile
            role="radio"
            label={label}
            selected={value === gender}
            onPress={() => onChange(gender)}
          />
        </View>
      ))}
    </ChoiceGroup>
  );
}

const styles = StyleSheet.create({ half: { flex: 1 } });
