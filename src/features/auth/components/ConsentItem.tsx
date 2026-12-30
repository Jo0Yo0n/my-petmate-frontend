import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PawStamp } from '@/components/PawStamp';
import { colors, size, space, type, weight } from '@/lib/theme';

/** 동의 한 줄. 줄 전체를 누를 수 있다. */
export function ConsentItem({
  label,
  required = false,
  checked,
  onPress,
}: {
  label: string;
  required?: boolean;
  checked: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={required ? `필수, ${label}` : label}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
    >
      <View style={[styles.circle, checked && styles.checked]}>
        <PawStamp visible={checked} size={16} />
      </View>
      <Text style={styles.label}>
        {required ? <Text style={styles.required}>필수 </Text> : null}
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
  },
  pressed: { opacity: 0.5 },
  circle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: size.border,
    borderColor: colors.muted,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: colors.action, borderColor: colors.action },
  label: {
    ...type.body,
    flex: 1,
    fontWeight: weight.semibold,
    color: colors.text,
  },
  required: { color: colors.textSub },
});
