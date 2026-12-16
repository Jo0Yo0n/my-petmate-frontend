import type { components } from '../api/openapi';

export type TimeSlot = components['schemas']['AvailableTimeSlot'];

export const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일'];
const DAY_CODES = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
// 요일별로 나눈 뒤의 개수다. 서버 계약의 상한과 같다.
const MAX_SLOTS = 21;

/** "HH:mm"을 분으로 바꾼다. "24:00"은 1440이고 형식이 틀리면 NaN이다. */
export function minutes(time: string) {
  if (time === '24:00') return 24 * 60;
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
    ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
    : NaN;
}

export function clock(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}

/** 고른 요일마다 항목 하나를 더한다. 추가할 수 없으면 안내 문구를 돌려준다. */
export function addSlots(
  slots: TimeSlot[],
  days: number[],
  start: string,
  end: string,
): { slots: TimeSlot[] } | { error: string } {
  const from = minutes(start);
  const to = minutes(end);
  if (!days.length) return { error: '요일을 하나 이상 선택해 주세요.' };
  if (!Number.isFinite(from) || !Number.isFinite(to))
    return { error: '시간을 HH:mm 형식으로 입력해 주세요.' };
  if (start === '24:00')
    return { error: '24:00은 종료 시간에만 쓸 수 있어요.' };
  if (from % 10 || to % 10)
    return { error: '시간은 10분 단위로 입력해 주세요.' };
  if (from >= to) return { error: '종료 시간은 시작 시간보다 늦어야 해요.' };

  const added = [...days].sort().map((day) => ({
    dayOfWeek: DAY_CODES[day],
    startTime: start,
    endTime: end,
  }));
  const overlaps = added.some((next) =>
    slots.some(
      (slot) =>
        slot.dayOfWeek === next.dayOfWeek &&
        from < minutes(slot.endTime) &&
        to > minutes(slot.startTime),
    ),
  );
  if (overlaps)
    return { error: '같은 요일의 시간이 겹치지 않게 설정해 주세요.' };
  if (slots.length + added.length > MAX_SLOTS)
    return { error: `요일별 시간은 ${MAX_SLOTS}개까지 추가할 수 있어요.` };
  return { slots: [...slots, ...added] };
}

/** 시작·종료가 같은 항목을 화면의 한 줄로 묶는다. days는 요일 순서다. */
export function groupSlots(slots: TimeSlot[]) {
  const rows = new Map<
    string,
    { start: string; end: string; days: number[] }
  >();
  for (const { dayOfWeek, startTime, endTime } of slots) {
    const key = `${startTime}-${endTime}`;
    const row = rows.get(key) ?? { start: startTime, end: endTime, days: [] };
    row.days.push(DAY_CODES.indexOf(dayOfWeek));
    row.days.sort();
    rows.set(key, row);
  }
  return [...rows.values()];
}
