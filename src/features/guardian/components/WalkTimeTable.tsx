import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  DAY_NAMES,
  dayText,
  PERIODS,
  periodsOf,
  type TimeSlot,
} from '@/domain/guardian/timeSlots';
import { colors, radius, space, type, weight } from '@/lib/theme';
import { WalkTimeHeader } from './WalkTimeHeader';

/** "아침 평일, 저녁 월, 수, 금"처럼 표 전체를 한 번에 읽는다. */
function spokenTable(slots: TimeSlot[]) {
  return PERIODS.map(({ key, name }) => {
    const days = DAY_NAMES.map((_, day) => day).filter((day) =>
      periodsOf(slots, day).includes(key),
    );
    return days.length ? `${name} ${dayText(days)}` : '';
  })
    .filter(Boolean)
    .join(', ');
}

/** 읽기만 하는 요일·시간대 표. 누를 수 있는 골든과 구별되는 연한 풀색을 쓴다. */
export function WalkTimeTable({ slots }: { slots: TimeSlot[] }) {
  const labelWidth = 14 + 18 * useWindowDimensions().fontScale;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={spokenTable(slots)}
      style={styles.table}
    >
      <View style={styles.row}>
        <View style={{ width: labelWidth }} />
        <WalkTimeHeader />
      </View>
      {DAY_NAMES.map((name, day) => (
        <View key={name} style={styles.row}>
          <Text style={[styles.day, { width: labelWidth }]}>{name}</Text>
          {PERIODS.map(({ key }) => {
            const picked = periodsOf(slots, day).includes(key);
            return (
              <View key={key} style={[styles.cell, picked && styles.picked]}>
                {picked ? <View style={styles.dot} /> : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  day: {
    ...type.body,
    fontWeight: weight.bold,
    color: colors.text,
    textAlign: 'center',
  },
  cell: {
    flex: 1,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.inner,
    borderCurve: 'continuous',
    backgroundColor: colors.fill,
  },
  picked: { backgroundColor: colors.walkTime },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.walkTimeDot,
  },
});
