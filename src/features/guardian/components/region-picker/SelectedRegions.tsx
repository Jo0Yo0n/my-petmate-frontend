import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DesignIcon } from '@/components/DesignIcon';
import type { SelectedRegion } from '@/domain/guardian/types';
import { regionName } from '@/domain/guardian/regionName';
import { colors, radius, size, space, type, weight } from '@/lib/theme';

/** 고른 동네를 모아 보여 준다. 누르면 빠지고, 하나도 없으면 줄을 만들지 않는다. */
export function SelectedRegions({
  value,
  onRemove,
}: {
  value: SelectedRegion[];
  onRemove: (id: string) => void;
}) {
  if (!value.length) return null;
  return (
    <View style={styles.row}>
      {value.map((region) => {
        const name = regionName(region, value);
        return (
          <Pressable
            key={region.id}
            accessibilityRole="button"
            accessibilityLabel={`${name} 빼기`}
            onPress={() => onRemove(region.id)}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
          >
            <Text style={styles.name}>{name}</Text>
            <DesignIcon name="x" size={15} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  chip: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingVertical: space.s,
    paddingHorizontal: space.m,
    borderRadius: radius.inner,
    borderCurve: 'continuous',
    backgroundColor: colors.selected,
  },
  pressed: { backgroundColor: colors.action },
  name: {
    ...type.body,
    fontWeight: weight.semibold,
    color: colors.text,
    flexShrink: 1,
  },
});
