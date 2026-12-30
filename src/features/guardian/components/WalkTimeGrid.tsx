import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { PawStamp } from '@/components/PawStamp';
import {
  isPainted,
  paint,
  PERIODS,
  type TimeSlot,
} from '@/domain/guardian/timeSlots';
import { colors, radius, size, space, type, weight } from '@/lib/theme';
import { useWalkTimeDrag } from './useWalkTimeDrag';
import { spokenHours, WalkTimeHeader } from './WalkTimeHeader';

export type WalkTimeRow = {
  name: string;
  detail?: string;
  /** 화면 읽기에 쓰는 이름 */
  spoken: string;
  days: readonly number[];
};

/** 칸을 누르거나 끌어서 고르는 표. 줄 하나가 요일 하나일 수도, 여러 개일 수도 있다. */
export function WalkTimeGrid({
  rows,
  slots,
  onChange,
}: {
  rows: readonly WalkTimeRow[];
  slots: TimeSlot[];
  onChange: (slots: TimeSlot[]) => void;
}) {
  const { fontScale } = useWindowDimensions();
  const grouped = rows.some(({ days }) => days.length > 1);
  const labelWidth = (grouped ? 16 : 18) + (grouped ? 32 : 16) * fontScale;
  const gap = grouped ? space.s : space.xs;
  const { gesture, layoutRef } = useWalkTimeDrag({
    rows: rows.map(({ days }) => days),
    slots,
    onChange,
  });
  const everyDay = rows.flatMap(({ days }) => days);

  return (
    <View style={[styles.table, { gap }]}>
      <View style={[styles.row, { gap }]}>
        <View style={{ width: labelWidth }} />
        <WalkTimeHeader
          onPressPeriod={
            grouped
              ? undefined
              : (period) =>
                  onChange(
                    paint(
                      slots,
                      everyDay,
                      period,
                      !isPainted(slots, everyDay, period),
                    ),
                  )
          }
        />
      </View>
      <GestureDetector gesture={gesture}>
        <View
          collapsable={false}
          onLayout={({ nativeEvent }) => {
            layoutRef.current = {
              ...layoutRef.current,
              labelWidth,
              width: nativeEvent.layout.width,
            };
          }}
          style={{ gap }}
        >
          {rows.map((row, index) => (
            <View
              key={row.name}
              onLayout={({ nativeEvent }) => {
                const measured = [...layoutRef.current.rows];
                measured[index] = nativeEvent.layout;
                layoutRef.current = { ...layoutRef.current, rows: measured };
              }}
              style={[styles.row, { gap }]}
            >
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[styles.day, { width: labelWidth }]}
              >
                <Text style={styles.dayName}>{row.name}</Text>
                {row.detail ? (
                  <Text style={styles.dayDetail}>{row.detail}</Text>
                ) : null}
              </View>
              {PERIODS.map((period) => {
                const selected = isPainted(slots, row.days, period.key);
                return (
                  <Pressable
                    key={period.key}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${row.spoken} ${period.name} ${spokenHours(period)}`}
                    accessibilityState={{ checked: selected }}
                    onPress={() =>
                      onChange(paint(slots, row.days, period.key, !selected))
                    }
                    style={[
                      styles.cell,
                      grouped && styles.tall,
                      selected && styles.selected,
                    ]}
                  >
                    <PawStamp visible={selected} size={grouped ? 28 : 22} />
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    padding: 10,
    borderRadius: radius.panel,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  row: { flexDirection: 'row' },
  day: { alignItems: 'center', justifyContent: 'center' },
  dayName: { ...type.body, fontWeight: weight.bold, color: colors.text },
  dayDetail: { ...type.caption, color: colors.textSub },
  cell: {
    flex: 1,
    minHeight: size.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.inner,
    borderCurve: 'continuous',
    borderWidth: size.border,
    borderColor: colors.line,
    backgroundColor: colors.fill,
  },
  tall: { minHeight: 84 },
  selected: { backgroundColor: colors.action, borderColor: colors.action },
});
