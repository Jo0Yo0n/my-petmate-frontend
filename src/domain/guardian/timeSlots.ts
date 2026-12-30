import type { components } from '@/api/openapi';

export type TimeSlot = components['schemas']['AvailableTimeSlot'];
export type Period = 'morning' | 'forenoon' | 'afternoon' | 'evening';

// 요일은 월요일이 0이다.
export const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일'];
const DAY_CODES = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

export const PERIODS: readonly {
  key: Period;
  name: string;
  start: string;
  end: string;
}[] = [
  { key: 'morning', name: '아침', start: '06:00', end: '09:00' },
  { key: 'forenoon', name: '오전', start: '09:00', end: '12:00' },
  { key: 'afternoon', name: '오후', start: '12:00', end: '18:00' },
  { key: 'evening', name: '저녁', start: '18:00', end: '21:00' },
];

export const DAY_GROUPS: readonly {
  name: string;
  days: readonly number[];
}[] = [
  { name: '평일', days: [0, 1, 2, 3, 4] },
  { name: '주말', days: [5, 6] },
];

/** 그 요일에 고른 시간대. 구간과 1분이라도 겹치면 고른 것으로 본다. */
export function periodsOf(slots: TimeSlot[], day: number): Period[] {
  const ofDay = slots.filter((slot) => slot.dayOfWeek === DAY_CODES[day]);
  // "HH:mm"은 자릿수가 같아 글자 그대로 비교해도 시각 순서와 같다.
  return PERIODS.filter(({ start, end }) =>
    ofDay.some((slot) => slot.startTime < end && slot.endTime > start),
  ).map(({ key }) => key);
}

/** 네 시간대에 맞추고, 같은 요일에서 맞닿은 시간대를 한 구간으로 합친다. */
export function normalizeSlots(slots: TimeSlot[]): TimeSlot[] {
  return DAY_CODES.flatMap((dayOfWeek, day) => {
    const picked = periodsOf(slots, day);
    const merged: TimeSlot[] = [];
    for (const { key, start, end } of PERIODS) {
      if (!picked.includes(key)) continue;
      const last = merged.at(-1);
      if (last?.endTime === start) last.endTime = end;
      else merged.push({ dayOfWeek, startTime: start, endTime: end });
    }
    return merged;
  });
}

/** 여러 요일의 한 시간대를 고르거나 푼다. */
export function paint(
  slots: TimeSlot[],
  days: readonly number[],
  period: Period,
  on: boolean,
): TimeSlot[] {
  const { start, end } = PERIODS.find(({ key }) => key === period)!;
  const cells = DAY_CODES.flatMap((dayOfWeek, day) =>
    PERIODS.filter(
      ({ key }) =>
        periodsOf(slots, day).includes(key) &&
        !(days.includes(day) && key === period),
    ).map((cell) => ({
      dayOfWeek,
      startTime: cell.start,
      endTime: cell.end,
    })),
  );
  const added = on
    ? days.map((day) => ({
        dayOfWeek: DAY_CODES[day],
        startTime: start,
        endTime: end,
      }))
    : [];
  return normalizeSlots([...cells, ...added]);
}

/** 그 요일들의 시간대를 모두 골랐는지 */
export function isPainted(
  slots: TimeSlot[],
  days: readonly number[],
  period: Period,
) {
  return days.every((day) => periodsOf(slots, day).includes(period));
}

/** 평일·주말 표에서 빈칸으로 보이지만 실제로는 골라져 있는 칸의 수 */
export function partialCellCount(slots: TimeSlot[]) {
  return DAY_GROUPS.flatMap(({ days }) =>
    PERIODS.map(({ key }) => {
      const picked = days.filter((day) => periodsOf(slots, day).includes(key));
      return picked.length === days.length ? 0 : picked.length;
    }),
  ).reduce((sum, count) => sum + count, 0);
}

/** "매일", "평일", "토요일", "월, 수, 금"처럼 쓴다. */
export function dayText(days: readonly number[]) {
  if (days.length === 7) return '매일';
  const group = DAY_GROUPS.find(
    (candidate) => candidate.days.join() === days.join(),
  );
  if (group) return group.name;
  return days.length === 1
    ? `${DAY_NAMES[days[0]]}요일`
    : days.map((day) => DAY_NAMES[day]).join(', ');
}

/** 그 시간대를 고른 요일 */
function daysAt(slots: TimeSlot[], period: Period) {
  return DAY_NAMES.map((_, day) => day).filter((day) =>
    periodsOf(slots, day).includes(period),
  );
}

/** 한 줄로 줄여 쓴다. 두 시간대까지는 그대로, 셋부터는 날수로 쓴다. */
export function walkTimeSummary(slots: TimeSlot[]) {
  const picked = PERIODS.map(({ key, name }) => ({
    name,
    days: daysAt(slots, key),
  })).filter(({ days }) => days.length > 0);
  if (picked.length < 3)
    return picked
      .map(({ name, days }) => `${dayText(days)} ${name}`)
      .join(' / ');
  return `일주일에 ${new Set(picked.flatMap(({ days }) => days)).size}일`;
}

/** 시간대마다 한 줄로 쓴다. 불규칙한 요일이 넷 이상이면 날수로 줄인다. */
export function walkTimeLines(slots: TimeSlot[]) {
  return PERIODS.map(({ key, name }) => {
    const days = daysAt(slots, key);
    const full = dayText(days);
    const shortened = days.length > 3 && full.includes(',');
    return {
      period: key,
      days,
      shortened,
      text: `${shortened ? `일주일에 ${days.length}일` : full} ${name}`,
    };
  })
    .filter(({ days }) => days.length > 0)
    .map(({ period, text, shortened }) => ({ period, text, shortened }));
}
