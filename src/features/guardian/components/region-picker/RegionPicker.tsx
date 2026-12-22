import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DesignIcon } from '@/components/DesignIcon';
import type { SelectedRegion } from '@/domain/guardian/types';
import { RegionSheet } from './RegionSheet';

type RegionPickerProps = {
  value: SelectedRegion[];
  onChange: (value: SelectedRegion[]) => void;
  error?: string;
};

/** 고른 동네 칩과 선택 시트를 여는 버튼. 시트에서 완료해야 value가 바뀐다. */
export function RegionPicker({ value, onChange, error }: RegionPickerProps) {
  const [open, setOpen] = useState(false);
  // 열 때마다 시트를 새로 만들어 이전에 고르다 만 값을 버린다.
  const [session, setSession] = useState(0);

  // 다른 시·군·구에 같은 이름의 동이 있으면 전체 경로를 보여 준다.
  function chipText({ path }: SelectedRegion) {
    const name = path[path.length - 1];
    const same = value.filter((item) => item.path.at(-1) === name);
    return same.length > 1 ? path.join(' ') : name;
  }

  return (
    <View>
      <View style={styles.heading}>
        <Text style={styles.label}>주 활동 지역</Text>
        <Text style={styles.count}>{value.length}/3</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="산책 지역 선택"
        onPress={() => {
          setSession(session + 1);
          setOpen(true);
        }}
        style={styles.trigger}
      >
        <View style={styles.locationIcon}>
          <DesignIcon name="map-pin" color="#8D6B24" />
        </View>
        <View style={styles.triggerCopy}>
          <Text style={styles.triggerTitle}>지역 선택하기</Text>
          <Text style={styles.hint}>자주 산책하는 동네를 알려 주세요</Text>
        </View>
        <DesignIcon name="caret-right" size={20} color="#6C6457" />
      </Pressable>
      <View style={styles.chips}>
        {value.map((region) => (
          <View key={region.id} style={styles.chip}>
            <Text style={styles.chipText}>{chipText(region)}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${chipText(region)} 삭제`}
              onPress={() =>
                onChange(value.filter((item) => item.id !== region.id))
              }
              style={styles.remove}
            >
              <DesignIcon name="x" size={14} />
            </Pressable>
          </View>
        ))}
      </View>
      <Text style={styles.help}>
        한 곳 이상, 최대 3곳까지 선택할 수 있어요.
      </Text>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <RegionSheet
        key={session}
        visible={open}
        initial={value}
        onClose={() => setOpen(false)}
        onConfirm={(next) => {
          onChange(next);
          setOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  label: { color: '#332E24', fontSize: 18, lineHeight: 25, fontWeight: '700' },
  count: { color: '#6C6457', fontSize: 13, lineHeight: 20 },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 18,
    backgroundColor: '#F1EDE4',
  },
  locationIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#FFFEFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerCopy: { flex: 1, gap: 4 },
  triggerTitle: {
    color: '#332E24',
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  hint: { color: '#6C6457', fontSize: 13, lineHeight: 21 },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    borderRadius: 22,
    backgroundColor: '#F7EDD0',
  },
  chipText: { color: '#332E24', fontSize: 14, lineHeight: 20 },
  remove: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  help: {
    color: '#6C6457',
    fontSize: 13,
    lineHeight: 21,
    marginTop: 10,
    marginBottom: 24,
  },
  error: { color: '#B42318', fontSize: 13, lineHeight: 21, marginVertical: 8 },
});
