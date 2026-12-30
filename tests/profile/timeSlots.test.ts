import { expect, test } from '@jest/globals';
import {
  dayText,
  isPainted,
  normalizeSlots,
  paint,
  partialCellCount,
  periodsOf,
  walkTimeLines,
  walkTimeSummary,
  type TimeSlot,
} from '@/domain/guardian/timeSlots';

const slot = (
  dayOfWeek: TimeSlot['dayOfWeek'],
  startTime: string,
  endTime: string,
): TimeSlot => ({ dayOfWeek, startTime, endTime });
const weekday = [0, 1, 2, 3, 4];
const tuesday = [slot('tue', '06:00', '09:00')];

test('구간과 1분이라도 겹치는 시간대를 고른 것으로 본다', () => {
  expect(periodsOf([slot('sat', '09:00', '12:00')], 5)).toEqual(['forenoon']);
  expect(periodsOf([slot('sat', '10:00', '13:00')], 5)).toEqual([
    'forenoon',
    'afternoon',
  ]);
  expect(periodsOf([slot('sat', '10:00', '13:00')], 6)).toEqual([]);
});

test('맞닿은 시간대는 한 구간으로 합치고 요일, 시각 순서로 놓는다', () => {
  expect(
    normalizeSlots([
      slot('wed', '18:00', '21:00'),
      slot('mon', '09:00', '12:00'),
      slot('mon', '06:00', '09:00'),
      slot('mon', '18:00', '21:00'),
    ]),
  ).toEqual([
    slot('mon', '06:00', '12:00'),
    slot('mon', '18:00', '21:00'),
    slot('wed', '18:00', '21:00'),
  ]);
});

test('네 시간대를 완전히 벗어난 예전 구간은 버린다', () => {
  expect(normalizeSlots([slot('mon', '22:00', '24:00')])).toEqual([]);
  expect(normalizeSlots([slot('mon', '05:00', '06:00')])).toEqual([]);
});

test('평일 칸은 다섯 요일을 모두 골랐을 때만 고른 것이다', () => {
  expect(isPainted(tuesday, weekday, 'morning')).toBe(false);
  expect(partialCellCount(tuesday)).toBe(1);
  const all = paint(tuesday, weekday, 'morning', true);
  expect(isPainted(all, weekday, 'morning')).toBe(true);
  expect(partialCellCount(all)).toBe(0);
  expect(paint(tuesday, weekday, 'morning', false)).toEqual([]);
});

test('요일 묶음을 짧게 쓴다', () => {
  expect(dayText([0, 1, 2, 3, 4, 5, 6])).toBe('매일');
  expect(dayText(weekday)).toBe('평일');
  expect(dayText([5, 6])).toBe('주말');
  expect(dayText([5])).toBe('토요일');
  expect(dayText([0, 2, 4])).toBe('월, 수, 금');
});

test('불규칙한 세 요일은 그대로 쓰고 네 요일부터 날수로 줄인다', () => {
  const lines = (days: number[]) =>
    walkTimeLines(paint([], days, 'evening', true));
  expect(lines([0, 2, 4])).toEqual([
    { period: 'evening', text: '월, 수, 금 저녁', shortened: false },
  ]);
  expect(lines([0, 1, 2, 4])).toEqual([
    { period: 'evening', text: '일주일에 4일 저녁', shortened: true },
  ]);
  expect(lines(weekday)).toEqual([
    { period: 'evening', text: '평일 저녁', shortened: false },
  ]);
});

test('수정 화면의 한 줄에는 두 시간대까지 그대로, 셋부터는 날수로 쓴다', () => {
  const at = (
    dayOfWeek: 'mon' | 'sat',
    startTime: string,
    endTime: string,
  ) => ({
    dayOfWeek,
    startTime,
    endTime,
  });
  expect(walkTimeSummary([])).toBe('');
  expect(
    walkTimeSummary([at('mon', '06:00', '09:00'), at('sat', '18:00', '21:00')]),
  ).toBe('월요일 아침 / 토요일 저녁');
  expect(
    walkTimeSummary([at('mon', '06:00', '18:00'), at('sat', '18:00', '21:00')]),
  ).toBe('일주일에 2일');
});
