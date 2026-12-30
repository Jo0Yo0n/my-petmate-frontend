import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DesignIcon } from '@/components/DesignIcon';
import { PERIODS, type Period } from '@/domain/guardian/timeSlots';
import { colors, radius, space, type, weight } from '@/lib/theme';

const hour = (time: string) => String(Number(time.slice(0, 2)));

/** "6시부터 9시" */
export function spokenHours({ start, end }: { start: string; end: string }) {
  return `${hour(start)}시부터 ${hour(end)}시`;
}

/** 산책 시간 표의 맨 윗줄. onPressPeriod가 있으면 그 시간대를 모든 요일에 고른다. */
export function WalkTimeHeader({
  onPressPeriod,
}: {
  onPressPeriod?: (period: Period) => void;
}) {
  return PERIODS.map((period) => {
    const content = (
      <>
        <DesignIcon name={`time-${period.key}`} />
        <Text style={styles.name}>{period.name}</Text>
        {/* 글자가 커지면 물결표 뒤에서 줄을 바꾼다. */}
        <Text style={styles.hours}>
          {`${hour(period.start)}~\u200b${hour(period.end)}시`}
        </Text>
      </>
    );
    return onPressPeriod ? (
      <Pressable
        key={period.key}
        accessibilityRole="button"
        accessibilityLabel={`${period.name} ${spokenHours(period)}, 모든 요일 한 번에 고르기`}
        onPress={() => onPressPeriod(period.key)}
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}
      >
        {content}
      </Pressable>
    ) : (
      <View
        key={period.key}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.head}
      >
        {content}
      </View>
    );
  });
}

const styles = StyleSheet.create({
  head: {
    flex: 1,
    alignItems: 'center',
    gap: space.xxs,
    paddingVertical: space.s,
    borderRadius: radius.inner,
    borderCurve: 'continuous',
  },
  pressed: { backgroundColor: colors.fill },
  name: { ...type.label, fontWeight: weight.bold, color: colors.text },
  hours: { ...type.caption, color: colors.textSub, textAlign: 'center' },
});
