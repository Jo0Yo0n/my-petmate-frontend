import { beforeEach, expect, test } from '@jest/globals';
import { useState } from 'react';
import type { TimeSlot } from '@/domain/guardian/timeSlots';
import { WalkTimePicker } from '@/features/guardian/components/WalkTimePicker';
import {
  cellsAlong,
  paintTo,
  type GridLayout,
} from '@/features/guardian/components/walkTimeDrag';
import { hostOf, render, tap } from './touch';

let slots: TimeSlot[];
let screen: ReturnType<typeof render>;

function Picker({ initial }: { initial: TimeSlot[] }) {
  const [value, setValue] = useState(initial);
  return (
    <WalkTimePicker
      value={value}
      onChange={(next) => {
        slots = next;
        setValue(next);
      }}
    />
  );
}
const open = (initial: TimeSlot[] = []) => {
  slots = initial;
  screen = render(<Picker initial={initial} />);
};
const checked = (label: string) =>
  hostOf(screen, label).props.accessibilityState.checked;
const text = () => JSON.stringify(screen.toJSON());
const morning = (dayOfWeek: TimeSlot['dayOfWeek']): TimeSlot => ({
  dayOfWeek,
  startTime: '06:00',
  endTime: '09:00',
});

beforeEach(() => open());

test('평일 칸을 누르면 월~금이 모두 골라지고 다시 누르면 풀린다', () => {
  tap(screen, '평일 아침 6시부터 9시');
  expect(slots.map((slot) => slot.dayOfWeek)).toEqual([
    'mon',
    'tue',
    'wed',
    'thu',
    'fri',
  ]);
  expect(checked('평일 아침 6시부터 9시')).toBe(true);
  tap(screen, '평일 아침 6시부터 9시');
  expect(slots).toEqual([]);
});

test('일부만 고른 평일 칸은 빈칸으로 보이고 몇 칸이 더 있는지 알린다', () => {
  open([morning('tue')]);
  expect(checked('평일 아침 6시부터 9시')).toBe(false);
  expect(text()).toContain('요일마다 다르게 고른 1칸이 더 있어요.');
  tap(screen, '평일 아침 6시부터 9시');
  expect(slots).toHaveLength(5);
  expect(text()).not.toContain('칸이 더 있어요.');
});

test('요일 표로 바꿔도 고른 시간이 같다', () => {
  tap(screen, '주말 저녁 18시부터 21시');
  tap(screen, '요일마다 다르게');
  expect(checked('토요일 저녁 18시부터 21시')).toBe(true);
  expect(checked('일요일 저녁 18시부터 21시')).toBe(true);
  expect(checked('금요일 저녁 18시부터 21시')).toBe(false);
});

test('모두 지우기를 누르면 고른 칸이 없어진다', () => {
  expect(hostOf(screen, '모두 지우기').props.accessibilityState.disabled).toBe(
    true,
  );
  tap(screen, '평일 오후 12시부터 18시');
  tap(screen, '모두 지우기');
  expect(slots).toEqual([]);
  expect(checked('평일 오후 12시부터 18시')).toBe(false);
});

test('칸은 요일과 시간대를 이름으로 갖고 checkbox로 읽힌다', () => {
  tap(screen, '요일마다 다르게');
  expect(hostOf(screen, '월요일 아침 6시부터 9시').props).toMatchObject({
    accessibilityRole: 'checkbox',
    accessibilityState: { checked: false },
  });
});

// 이름 칸 30, 칸 네 개가 100씩, 줄 두 개가 50씩인 표
const layout: GridLayout = {
  labelWidth: 30,
  width: 430,
  rows: [
    { y: 0, height: 50 },
    { y: 50, height: 50 },
  ],
};

test('빨리 끌어도 앞 점과 지금 점 사이의 칸을 건너뛰지 않는다', () => {
  expect(
    cellsAlong(layout, { x: 40, y: 20 }, { x: 420, y: 20 }).map(
      ({ row, column }) => [row, column],
    ),
  ).toEqual([
    [0, 0],
    [0, 1],
    [0, 2],
    [0, 3],
  ]);
});

test('표를 벗어난 곳은 칠하지 않는다', () => {
  expect(cellsAlong(layout, { x: 10, y: 20 }, { x: 20, y: 20 })).toEqual([]);
  expect(cellsAlong(layout, { x: 40, y: 110 }, { x: 40, y: 140 })).toEqual([]);
});

test('평일 칸에서 주말 칸까지 끌면 처음 칸이 정한 대로 고르기만 한다', () => {
  const rows = [
    [0, 1, 2, 3, 4],
    [5, 6],
  ];
  const weekendMorning = [morning('sat'), morning('sun')];
  const start = { slots: weekendMorning, last: { x: 40, y: 20 }, done: [] };
  const across = paintTo(start, rows, layout, { x: 40, y: 80 });
  expect(across.on).toBe(true);
  // 이미 골라진 주말 아침은 풀리지 않고, 지나온 평일 아침으로 돌아가도 그대로다.
  expect(across.slots).toHaveLength(7);
  expect(paintTo(across, rows, layout, { x: 40, y: 20 }).slots).toHaveLength(7);
});
