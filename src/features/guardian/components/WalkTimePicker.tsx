import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  LayoutAnimationConfig,
  withSpring,
} from 'react-native-reanimated';
import { FieldMessage } from '@/components/FieldMessage';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TextButton } from '@/components/TextButton';
import {
  DAY_GROUPS,
  DAY_NAMES,
  partialCellCount,
  type TimeSlot,
} from '@/domain/guardian/timeSlots';
import { quick } from '@/lib/motion';
import { colors, space, type } from '@/lib/theme';
import { WalkTimeGrid, type WalkTimeRow } from './WalkTimeGrid';

const details: Record<string, string> = { 평일: '월~금', 주말: '토, 일' };
const tables: Record<'group' | 'day', WalkTimeRow[]> = {
  group: DAY_GROUPS.map(({ name, days }) => ({
    name,
    detail: details[name],
    spoken: name,
    days,
  })),
  day: DAY_NAMES.map((name, day) => ({
    name,
    spoken: `${name}요일`,
    days: [day],
  })),
};

// 새 표가 위에서 조금 내려오며 나타난다.
function drop() {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: -space.s }] },
    animations: {
      opacity: withSpring(1, quick),
      transform: [{ translateY: withSpring(0, quick) }],
    },
  };
}

/** 산책할 수 있는 시간. 두 표는 같은 값을 다르게 보여 준다. */
export function WalkTimePicker({
  value,
  onChange,
  error,
}: {
  value: TimeSlot[];
  onChange: (value: TimeSlot[]) => void;
  error?: string;
}) {
  const [table, setTable] = useState<'group' | 'day'>('group');
  const hidden = table === 'group' ? partialCellCount(value) : 0;
  return (
    <View style={styles.picker}>
      <SegmentedControl
        label="시간을 고르는 방법"
        options={[
          { value: 'group', label: '평일·주말' },
          { value: 'day', label: '요일마다 다르게' },
        ]}
        value={table}
        onChange={setTable}
      />
      <LayoutAnimationConfig skipEntering>
        <Animated.View key={table} entering={drop}>
          <WalkTimeGrid
            rows={tables[table]}
            slots={value}
            onChange={onChange}
          />
        </Animated.View>
      </LayoutAnimationConfig>
      <View style={styles.line}>
        <Text style={styles.note}>
          {hidden
            ? `요일마다 다르게 고른 ${hidden}칸이 더 있어요.`
            : '칸을 누르거나 쭉 끌어서 골라요.'}
        </Text>
        <TextButton
          label="모두 지우기"
          disabled={!value.length}
          onPress={() => onChange([])}
        />
      </View>
      <FieldMessage error={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: space.m },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  note: { ...type.label, flex: 1, color: colors.textSub },
});
