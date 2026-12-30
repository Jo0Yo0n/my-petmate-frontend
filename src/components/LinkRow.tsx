import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, space, type, weight } from '@/lib/theme';
import { DesignIcon } from './DesignIcon';

/** 판 안에서 다른 화면을 여는 한 줄 */
export function LinkRow({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Text style={styles.label}>{label}</Text>
      <DesignIcon name="caret-right" size={18} color={colors.textSub} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
  },
  pressed: { opacity: 0.5 },
  label: {
    ...type.body,
    flex: 1,
    fontWeight: weight.semibold,
    color: colors.text,
  },
});
