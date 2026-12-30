import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, size, space, type, weight } from '@/lib/theme';

/** 다른 내용을 보러 갈 때 쓰는 탭. 폭이 모자라면 다음 줄로 넘긴다. */
export function UnderlineTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: readonly { key: string; label: string }[];
  value: string | undefined;
  onChange: (key: string) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {tabs.map(({ key, label }) => {
        const selected = key === value;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => onChange(key)}
            style={[styles.tab, selected && styles.selected]}
          >
            <Text style={[styles.label, selected && styles.selectedLabel]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.l,
    borderBottomWidth: size.border,
    borderColor: colors.line,
  },
  tab: {
    minHeight: 46,
    justifyContent: 'center',
    paddingHorizontal: space.xxs,
    borderBottomWidth: 3,
    borderColor: 'transparent',
    marginBottom: -size.border,
  },
  selected: { borderColor: colors.icon },
  label: {
    ...type.body,
    fontWeight: weight.semibold,
    color: colors.textSub,
  },
  selectedLabel: { color: colors.text },
});
