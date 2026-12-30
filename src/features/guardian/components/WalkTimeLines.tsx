import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { InfoLine } from '@/components/InfoLine';
import { Sheet } from '@/components/Sheet';
import { TextButton } from '@/components/TextButton';
import { walkTimeLines, type TimeSlot } from '@/domain/guardian/timeSlots';
import { size, space } from '@/lib/theme';
import { WalkTimeTable } from './WalkTimeTable';

/** 산책 시간을 시간대마다 한 줄로 쓴다. 줄여 썼으면 표로 모두 볼 수 있다. */
export function WalkTimeLines({ slots }: { slots: TimeSlot[] }) {
  const [isTableOpen, setIsTableOpen] = useState(false);
  const lines = walkTimeLines(slots);
  if (!lines.length)
    return <InfoLine icon="time-forenoon" text="아직 고르지 않았어요" />;
  return (
    <>
      {lines.map(({ period, text }) => (
        <InfoLine key={period} icon={`time-${period}`} text={text} />
      ))}
      {lines.some(({ shortened }) => shortened) ? (
        <View style={styles.more}>
          <TextButton
            label="요일 모두 보기"
            onPress={() => setIsTableOpen(true)}
          />
        </View>
      ) : null}
      <Sheet
        title="내 산책 시간"
        visible={isTableOpen}
        onClose={() => setIsTableOpen(false)}
      >
        <WalkTimeTable slots={slots} />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  // 글자 버튼을 아이콘 옆의 글에 맞춘다.
  more: { marginLeft: size.infoIcon + space.m },
});
