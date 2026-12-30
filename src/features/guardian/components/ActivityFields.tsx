import { StyleSheet, View } from 'react-native';
import type { Activity } from '@/domain/guardian/types';
import { space } from '@/lib/theme';
import { RegionPicker } from './region-picker/RegionPicker';
import { WalkTimePicker } from './WalkTimePicker';

/** 동네와 산책 시간을 한 화면에 함께 놓는다. 단계가 나뉘면 없앤다. */
export function ActivityFields({
  value,
  onChange,
  errors,
}: {
  value: Activity;
  onChange: (value: Activity) => void;
  errors?: { regions?: string; slots?: string };
}) {
  return (
    <View style={styles.fields}>
      <RegionPicker
        value={value.regions}
        onChange={(regions) => onChange({ ...value, regions })}
        error={errors?.regions}
      />
      <WalkTimePicker
        value={value.slots}
        onChange={(slots) => onChange({ ...value, slots })}
        error={errors?.slots}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fields: { gap: space.xl, marginVertical: space.l },
});
