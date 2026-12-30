import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, size, space, type, weight } from '@/lib/theme';

/** 같은 내용을 고르는 방법이 둘일 때 쓴다. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityLabel={label} style={styles.track}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            style={[styles.option, selected && styles.selected]}
          >
            <Text style={[styles.label, selected && styles.selectedLabel]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    gap: space.xs,
    padding: space.xs,
    borderRadius: radius.inner + space.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.placeholder,
  },
  option: {
    flex: 1,
    minHeight: size.touch,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.s,
    borderRadius: radius.inner,
    borderCurve: 'continuous',
  },
  selected: {
    backgroundColor: colors.surface,
    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.1)',
  },
  label: {
    ...type.body,
    fontWeight: weight.semibold,
    color: colors.textSub,
    textAlign: 'center',
  },
  selectedLabel: { color: colors.text },
});
