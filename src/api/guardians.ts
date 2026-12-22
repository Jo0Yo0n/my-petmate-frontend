import { isRecord } from './isRecord';
import type { components } from './openapi';

export type Guardian = components['schemas']['Guardian'];

/**
 * 보호자 캐시의 쿼리 키. 세션 세대 번호를 넣는다.
 * 끝난 세션의 늦은 응답이 다음 세션의 보호자를 덮어쓰지 않게 하기 위해서다.
 */
export const guardianKeys = {
  all: ['guardian'] as const,
  me: (generation: number) => ['guardian', 'me', generation] as const,
};

/** /api/guardians/me 응답이 Guardian 계약과 맞는지 확인한다. */
export function isGuardian(g: unknown): g is Guardian {
  if (!isRecord(g)) return false;
  return (
    typeof g.id === 'string' &&
    typeof g.email === 'string' &&
    typeof g.nickname === 'string' &&
    g.status === 'active' &&
    (g.profileType === 'individual'
      ? g.gender === 'female' || g.gender === 'male'
      : (g.profileType === 'couple' || g.profileType === 'family') &&
        (g.gender === null || g.gender === 'female' || g.gender === 'male')) &&
    (g.discoveryStatus === 'searching' || g.discoveryStatus === 'paused') &&
    (g.photoUrl === null || typeof g.photoUrl === 'string') &&
    Array.isArray(g.activityRegions) &&
    g.activityRegions.every(
      (region: unknown) =>
        isRecord(region) &&
        typeof region.id === 'string' &&
        Array.isArray(region.path) &&
        region.path.length >= 1 &&
        region.path.length <= 3 &&
        region.path.every(
          (segment: unknown) =>
            isRecord(segment) &&
            (segment.level === 'sido' ||
              segment.level === 'sgg' ||
              segment.level === 'umd') &&
            typeof segment.name === 'string',
        ),
    ) &&
    Array.isArray(g.availableTimeSlots) &&
    g.availableTimeSlots.every(
      (slot: unknown) =>
        isRecord(slot) &&
        typeof slot.dayOfWeek === 'string' &&
        /^(mon|tue|wed|thu|fri|sat|sun)$/.test(slot.dayOfWeek) &&
        typeof slot.startTime === 'string' &&
        typeof slot.endTime === 'string',
    )
  );
}
