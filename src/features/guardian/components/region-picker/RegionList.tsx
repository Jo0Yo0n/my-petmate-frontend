import type { UseQueryResult } from '@tanstack/react-query';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import type { Region } from '@/api/regions';
import { Bone, BoneGroup } from '@/components/Bone';
import { ChoiceTile } from '@/components/ChoiceTile';
import { DesignIcon } from '@/components/DesignIcon';
import { PressScale } from '@/components/PressScale';
import { StatePanel } from '@/components/StatePanel';
import { colors, radius, size, space, type, weight } from '@/lib/theme';

type RegionListProps = {
  query: UseQueryResult<Region[]>;
  /** 읍·면·동을 보고 있을 때의 시·군·구 이름 */
  parentName?: string;
  onBack: () => void;
  selectedIds: string[];
  /** 더 고를 수 없으면 고르지 않은 동네를 끈다. */
  full: boolean;
  onPress: (region: Region) => void;
};

export function RegionList({
  query,
  parentName,
  onBack,
  ...list
}: RegionListProps) {
  return (
    <View style={styles.list}>
      {parentName ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${parentName}, 다른 구 보기`}
          onPress={onBack}
          style={styles.back}
        >
          <DesignIcon name="arrow-left" size={20} />
          <Text style={styles.backText}>{parentName}</Text>
        </Pressable>
      ) : null}
      {query.data ? (
        <RegionTiles regions={query.data} {...list} />
      ) : query.isError && !query.isFetching ? (
        <StatePanel
          inCard
          picture="lost"
          title="동네를 불러오지 못했어요"
          text="잠시 뒤에 다시 시도해 주세요."
          action={{ label: '다시 시도', onPress: () => void query.refetch() }}
        />
      ) : (
        <BoneGroup style={styles.tiles}>
          {[0, 1, 2, 3].map((index) => (
            <Bone
              key={index}
              width="100%"
              height={size.field}
              radius={radius.button}
            />
          ))}
        </BoneGroup>
      )}
    </View>
  );
}

function RegionTiles({
  regions,
  selectedIds,
  full,
  onPress,
}: Pick<RegionListProps, 'selectedIds' | 'full' | 'onPress'> & {
  regions: Region[];
}) {
  const wide = useWindowDimensions().fontScale > 1.35;
  if (!regions.length)
    return <Text style={styles.empty}>고를 수 있는 동네가 없어요.</Text>;
  if (regions[0].level !== 'umd')
    return (
      <View style={styles.tiles}>
        {regions.map((region) => (
          <PressScale
            key={region.id}
            accessibilityRole="button"
            accessibilityLabel={region.name}
            onPress={() => onPress(region)}
            style={styles.tile}
            pressedStyle={styles.pressed}
          >
            <Text style={styles.tileText}>{region.name}</Text>
            <DesignIcon name="caret-right" size={18} />
          </PressScale>
        ))}
      </View>
    );
  return (
    <View style={styles.grid}>
      {regions.map((region) => {
        const selected = selectedIds.includes(region.id);
        return (
          <View key={region.id} style={wide ? styles.whole : styles.half}>
            <ChoiceTile
              role="checkbox"
              label={region.name}
              selected={selected}
              disabled={full && !selected}
              onPress={() => onPress(region)}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.s },
  back: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.s,
  },
  backText: { ...type.body, fontWeight: weight.bold, color: colors.text },
  tiles: { gap: space.s },
  tile: {
    minHeight: size.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingVertical: space.m,
    paddingLeft: space.l,
    paddingRight: space.m,
    backgroundColor: colors.surface,
    borderWidth: size.border,
    borderColor: colors.line,
    borderRadius: radius.button,
    borderCurve: 'continuous',
  },
  pressed: { backgroundColor: colors.fill },
  tileText: { ...type.body, flex: 1, color: colors.text },
  // 두 줄로 놓는다. 칸 사이 8은 양쪽 여백 4로 나눈다.
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -space.xs },
  half: { width: '50%', padding: space.xs },
  whole: { width: '100%', padding: space.xs },
  empty: { ...type.body, color: colors.textSub },
});
