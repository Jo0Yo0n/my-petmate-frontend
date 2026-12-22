import type { TimeSlot } from './timeSlots';

// path는 시·도부터 읍·면·동까지의 이름이다.
export type SelectedRegion = { id: string; path: string[] };

export type Activity = { regions: SelectedRegion[]; slots: TimeSlot[] };
