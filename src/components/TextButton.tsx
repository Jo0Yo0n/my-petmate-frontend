import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, size, type, weight } from '@/lib/theme';

const tones = {
  default: colors.text,
  sub: colors.textSub,
  danger: colors.danger,
};

/** 가끔 쓰는 동작에 쓰는 밑줄 그은 글자 버튼 */
export function TextButton({
  label,
  onPress,
  accessibilityLabel = label,
  tone = 'default',
  large = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  tone?: keyof typeof tones;
  /** 화면 제목 옆의 수정만 크게 쓴다. */
  large?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text
        style={[
          styles.label,
          large && styles.large,
          { color: tones[tone] },
          disabled && styles.disabled,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: size.touch, justifyContent: 'center' },
  pressed: { opacity: 0.5 },
  label: {
    ...type.label,
    fontWeight: weight.semibold,
    textDecorationLine: 'underline',
  },
  large: { ...type.body, fontWeight: weight.semibold },
  disabled: { color: colors.textHint, textDecorationLine: 'none' },
});
