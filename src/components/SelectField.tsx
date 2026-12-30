import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, size, space, type, weight } from '@/lib/theme';
import { DesignIcon } from './DesignIcon';
import { FieldMessage } from './FieldMessage';

/** 누르면 고르는 곳이 열리는 칸. 입력칸과 모양이 같고 아래 화살표가 붙는다. */
export function SelectField({
  label,
  value,
  placeholder,
  onPress,
  error,
}: {
  label: string;
  value?: string;
  placeholder: string;
  onPress: () => void;
  error?: string;
}) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          value ? `${label}, ${value}, 고르기` : `${label}, ${placeholder}`
        }
        accessibilityHint={error}
        onPress={onPress}
        style={({ pressed }) => [
          styles.field,
          pressed && styles.pressed,
          error ? styles.invalid : null,
        ]}
      >
        <Text style={[styles.value, !value && styles.placeholder]}>
          {value || placeholder}
        </Text>
        <DesignIcon name="caret-down" size={18} />
      </Pressable>
      <FieldMessage error={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    ...type.body,
    fontWeight: weight.bold,
    color: colors.text,
    marginBottom: space.m,
  },
  field: {
    minHeight: size.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
    borderWidth: size.border,
    borderColor: colors.line,
    borderRadius: radius.field,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  pressed: { backgroundColor: colors.fill },
  invalid: { borderColor: colors.danger },
  value: { ...type.body, flex: 1, color: colors.text },
  placeholder: { color: colors.textHint },
});
