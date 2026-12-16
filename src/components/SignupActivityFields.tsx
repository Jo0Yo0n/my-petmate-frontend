import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { DesignIcon } from './DesignIcon';
import { SignupRegionPicker, type SelectedRegion } from './SignupRegionPicker';
import { TimeRangeInput } from './TimeRangeInput';
import { addSlots, DAY_NAMES, groupSlots, type TimeSlot } from '../signup/time';

export type Activity = { regions: SelectedRegion[]; slots: TimeSlot[] };

type SignupActivityFieldsProps = {
  value: Activity;
  onChange: (value: Activity) => void;
  errors?: { regions?: string; slots?: string };
};

export function SignupActivityFields({
  value,
  onChange,
  errors,
}: SignupActivityFieldsProps) {
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('12:00');
  const rows = groupSlots(value.slots);
  function addTime() {
    const added = addSlots(value.slots, selectedDays, start, end);
    if ('error' in added)
      return Alert.alert('활동 시간을 확인해 주세요', added.error);
    onChange({ ...value, slots: added.slots });
    setSelectedDays([]);
    setStart('09:00');
    setEnd('12:00');
  }
  return (
    <View style={styles.activity}>
      <SignupRegionPicker
        value={value.regions}
        onChange={(regions) => onChange({ ...value, regions })}
        error={errors?.regions}
      />
      <View style={styles.editor}>
        <Text style={styles.legend}>활동 가능한 시간</Text>
        <View style={styles.days}>
          {DAY_NAMES.map((day, index) => (
            <Pressable
              key={day}
              accessibilityRole="checkbox"
              accessibilityLabel={`${day}요일`}
              accessibilityState={{ checked: selectedDays.includes(index) }}
              onPress={() =>
                setSelectedDays(
                  selectedDays.includes(index)
                    ? selectedDays.filter((value) => value !== index)
                    : [...selectedDays, index],
                )
              }
              style={[
                styles.day,
                selectedDays.includes(index) && styles.selected,
              ]}
            >
              <Text style={styles.dayText}>{day}</Text>
            </Pressable>
          ))}
        </View>
        <TimeRangeInput
          start={start}
          end={end}
          onStartChange={setStart}
          onEndChange={setEnd}
        />
        <View style={styles.addTimeRow}>
          <Text style={styles.hint}>요일과 시간을 선택한 뒤</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="추가하기"
            onPress={addTime}
            style={styles.addTime}
          >
            <Text style={styles.buttonText}>추가하기</Text>
          </Pressable>
        </View>
      </View>
      {rows.length ? (
        <View style={styles.slotList}>
          {rows.map((row, index) => (
            <View
              key={`${row.start}-${row.end}`}
              style={[
                styles.slot,
                index === rows.length - 1 && styles.lastSlot,
              ]}
            >
              <View style={styles.slotCopy}>
                <Text style={styles.slotDays}>
                  {row.days.map((day) => DAY_NAMES[day]).join(' · ')}
                </Text>
                <Text style={styles.hours}>
                  {row.start}–{row.end}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${row.start} ${row.end} 시간 삭제`}
                onPress={() =>
                  onChange({
                    ...value,
                    slots: value.slots.filter(
                      (slot) =>
                        slot.startTime !== row.start ||
                        slot.endTime !== row.end,
                    ),
                  })
                }
                style={styles.remove}
              >
                <DesignIcon name="x" size={16} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      {errors?.slots ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {errors.slots}
        </Text>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  activity: { marginTop: 28, marginBottom: 28 },
  hint: { color: '#6C6457', fontSize: 13, lineHeight: 21 },
  error: { color: '#B42318', fontSize: 13, lineHeight: 21 },
  legend: { color: '#332E24', fontSize: 18, fontWeight: '700', lineHeight: 25 },
  selected: { backgroundColor: '#F7EDD0', borderColor: '#8D6B24' },
  buttonText: { color: '#332E24', fontSize: 14, fontWeight: '600' },
  remove: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editor: {
    borderWidth: 1,
    borderColor: '#E4DED0',
    borderRadius: 18,
    backgroundColor: '#FFFEFB',
    paddingVertical: 18,
    paddingHorizontal: 14,
    marginTop: 20,
    marginBottom: 12,
  },
  days: { flexDirection: 'row', gap: 5, marginTop: 12, marginBottom: 24 },
  day: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#978B75',
    borderRadius: 11,
  },
  dayText: { color: '#332E24', fontSize: 16 },
  addTimeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
  },
  addTime: {
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#978B75',
    borderRadius: 12,
    backgroundColor: '#F7EDD0',
  },
  slotList: {
    marginTop: 12,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    marginBottom: 20,
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#EEE8DC',
    borderRadius: 14,
    backgroundColor: '#FBF8EF',
  },
  lastSlot: { borderBottomWidth: 0 },
  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderColor: '#E4DED0',
    minHeight: 48,
    paddingVertical: 4,
  },
  slotCopy: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 16,
    flexShrink: 1,
  },
  slotDays: {
    flexShrink: 1,
    color: '#6C6457',
    fontSize: 14,
    lineHeight: 22,
    includeFontPadding: false,
  },
  hours: {
    color: '#332E24',
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '600',
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
});
