import { useRef } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import type { TimeSlot } from '@/domain/guardian/timeSlots';
import {
  paintTo,
  type GridLayout,
  type Painting,
  type Point,
} from './walkTimeDrag';

/** 표를 끌어서 여러 칸을 한 번에 고르거나 푼다. */
export function useWalkTimeDrag({
  rows,
  slots,
  onChange,
}: {
  rows: readonly (readonly number[])[];
  slots: TimeSlot[];
  onChange: (slots: TimeSlot[]) => void;
}) {
  const layoutRef = useRef<GridLayout>({ labelWidth: 0, width: 0, rows: [] });
  const paintingRef = useRef<Painting>(undefined);

  function moveTo(point: Point) {
    const current = paintingRef.current;
    if (!current) return;
    const next = paintTo(current, rows, layoutRef.current, point);
    paintingRef.current = next;
    if (next.done.length > current.done.length) onChange(next.slots);
  }

  const pan = () =>
    Gesture.Pan()
      .runOnJS(true)
      .onStart(({ x, y, translationX, translationY }) => {
        // 끌기로 인정되기 전에 처음 닿은 자리부터 칠한다.
        const last = { x: x - translationX, y: y - translationY };
        paintingRef.current = { slots, last, done: [] };
        moveTo({ x, y });
      })
      .onUpdate(({ x, y }) => moveTo({ x, y }))
      .onFinalize(() => {
        paintingRef.current = undefined;
      });

  // 가로로 끌거나 0.2초 누른 뒤 끌 때만 고르기로 본다. 바로 세로로 밀면 화면을 스크롤한다.
  // 콜백은 손짓이 올 때만 불린다. 그리는 동안 ref를 읽지 않는다.
  /* eslint-disable react-hooks/refs */
  const gesture = Gesture.Race(
    pan().activeOffsetX([-8, 8]).failOffsetY([-8, 8]),
    pan().activateAfterLongPress(200),
  );
  /* eslint-enable react-hooks/refs */
  return { gesture, layoutRef };
}
