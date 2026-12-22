import type { components } from '@/api/openapi';
import type { TimeSlot } from './timeSlots';

export type ProfileType = components['schemas']['Guardian']['profileType'];
export type Gender = components['schemas']['Gender'];
export type DiscoveryStatus =
  components['schemas']['Guardian']['discoveryStatus'];

// path는 시·도부터 읍·면·동까지의 이름이다.
export type SelectedRegion = { id: string; path: string[] };
export type Activity = { regions: SelectedRegion[]; slots: TimeSlot[] };
