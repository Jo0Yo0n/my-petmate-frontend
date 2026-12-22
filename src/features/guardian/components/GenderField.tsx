import { StyleSheet, Text, View } from 'react-native';
import { Choices } from '@/components/Choices';
import { DesignIcon } from '@/components/DesignIcon';
import type { Gender } from '@/domain/guardian/types';

const genders: Gender[] = ['female', 'male'];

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
    <View style={styles.field}>
      <Text style={styles.label}>성별</Text>
      <Choices<Gender>
        label="성별"
        layout="gender"
        options={[
          ['female', '여성'],
          ['male', '남성'],
        ]}
        value={saved ?? value}
        onChange={onChange}
        disabledKeys={saved ? genders.filter((g) => g !== saved) : []}
        error={error}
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
  );
}

const styles = StyleSheet.create({
  field: { marginTop: 24 },
  label: { color: '#332E24', fontSize: 14, lineHeight: 21, fontWeight: '600' },
  note: { flexDirection: 'row', gap: 10, paddingTop: 2, paddingBottom: 6 },
  noteCopy: { flex: 1, color: '#6C6457', fontSize: 13, lineHeight: 22 },
});
