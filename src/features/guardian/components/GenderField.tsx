import { StyleSheet, View } from 'react-native';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ChoiceTile } from '@/components/ChoiceTile';
import type { Gender } from '@/domain/guardian/types';

const genders: [Gender, string][] = [
  ['female', '여성'],
  ['male', '남성'],
];

/**
 * 개인 보호자의 성별 선택. 서버는 한 번 저장한 성별을 바꾸지 못하게 한다.
 * saved가 있으면 그 값만 활성으로 보이고 바꿀 수 없다.
 */
export function GenderField({
  value,
  onChange,
  error,
  saved,
}: {
  value: Gender | undefined;
  onChange: (gender: Gender) => void;
  error?: string;
  saved?: Gender | null;
}) {
  return (
    <ChoiceGroup
      label="보호자님의 성별"
      row
      help={
        saved ? undefined : '상대 보호자에게 보이고, 나중에 바꿀 수 없어요.'
      }
      error={error}
    >
      {genders.map(([gender, label]) => (
        <View key={gender} style={styles.half}>
          <ChoiceTile
            role="radio"
            label={label}
            selected={(saved ?? value) === gender}
            disabled={Boolean(saved) && saved !== gender}
            onPress={() => onChange(gender)}
          />
        </View>
      ))}
    </ChoiceGroup>
  );
}

const styles = StyleSheet.create({ half: { flex: 1 } });
