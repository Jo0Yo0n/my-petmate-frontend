import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, size, space, type, weight } from '@/lib/theme';
import { DesignIcon } from './DesignIcon';
import { FieldMessage } from './FieldMessage';
import { PressScale } from './PressScale';

/** 이름과 지금 값을 보여 주고, 누르면 고치는 화면이 열리는 한 줄 */
export function RowButton({
  label,
  value,
  error,
  onPress,
}: {
  label: string;
  value: string;
  error?: string;
  onPress: () => void;
}) {
  return (
    <View>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={
          value ? `${label}, ${value}, 고르기` : `${label}, 골라 주세요`
        }
        accessibilityHint={error}
        onPress={onPress}
        style={[styles.row, error ? styles.invalid : null]}
        pressedStyle={styles.pressed}
      >
        <View style={styles.copy}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.value}>{value || '골라 주세요'}</Text>
        </View>
        <DesignIcon name="caret-right" size={18} />
      </PressScale>
      <FieldMessage error={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingVertical: space.m,
    paddingHorizontal: space.l,
    borderWidth: size.border,
    borderColor: colors.line,
    borderRadius: radius.button,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  invalid: { borderColor: colors.danger },
  pressed: { backgroundColor: colors.fill },
  copy: { flex: 1, gap: space.xxs },
  label: { ...type.body, fontWeight: weight.semibold, color: colors.text },
  value: { ...type.label, color: colors.textSub },
});
