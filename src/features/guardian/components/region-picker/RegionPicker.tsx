import { StyleSheet, Text, View } from 'react-native';
import type { Region } from '@/api/regions';
import { FieldMessage } from '@/components/FieldMessage';
import { UnderlineTabs } from '@/components/UnderlineTabs';
import type { SelectedRegion } from '@/domain/guardian/types';
import { colors, space, type } from '@/lib/theme';
import { useRegionTrail } from '../../useRegionTrail';
import { RegionList } from './RegionList';
import { SelectedRegions } from './SelectedRegions';

const MAX_REGIONS = 3;

/** 시·도 → 시·군·구 → 읍·면·동 순서로 동네를 고른다. 고르는 즉시 폼에 들어간다. */
export function RegionPicker({
  value,
  onChange,
  error,
}: {
  value: SelectedRegion[];
  onChange: (value: SelectedRegion[]) => void;
  error?: string;
}) {
  const { sidos, sido, sgg, list, openSido, openSgg, closeSgg } =
    useRegionTrail();
  const full = value.length >= MAX_REGIONS;
  const remove = (id: string) => onChange(value.filter((r) => r.id !== id));

  function toggle(region: Region) {
    if (value.some(({ id }) => id === region.id)) return remove(region.id);
    if (full) return;
    const path = [sido, sgg, region].flatMap((part) => part?.name ?? []);
    onChange([...value, { id: region.id, path }]);
  }

  return (
    <View style={styles.picker}>
      <Text accessibilityLiveRegion="polite" style={styles.note}>
        {full ? '3곳을 모두 골랐어요.' : '자주 걷는 동네를 3곳까지 골라요.'}
      </Text>
      <SelectedRegions value={value} onRemove={remove} />
      <FieldMessage error={error} />
      <UnderlineTabs
        tabs={sidos.map(({ id, name }) => ({ key: id, label: name }))}
        value={sido?.id}
        onChange={openSido}
      />
      <RegionList
        // 단계가 바뀌면 새로 그려 불러오는 표시가 다시 0.3초를 기다리게 한다.
        key={sgg?.id ?? sido?.id}
        query={list}
        parentName={sgg?.name}
        onBack={closeSgg}
        selectedIds={value.map(({ id }) => id)}
        full={full}
        onPress={(region) =>
          region.level === 'umd' ? toggle(region) : openSgg(region)
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: space.m },
  note: { ...type.label, color: colors.textSub },
});
