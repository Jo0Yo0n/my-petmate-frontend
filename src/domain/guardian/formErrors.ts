import type { Activity } from './types';

/**
 * 칸을 고치면 그 칸의 오류를 지운다. 유형을 바꾸면 성별을 묻는지도 달라지므로 함께 지운다.
 * 동네와 산책 시간은 한 값에 들어 있어 실제로 바뀐 쪽만 지운다.
 */
export function errorsAfter<Errors extends object>(
  errors: Errors,
  patch: { activity?: Activity; profileType?: unknown; chosenGender?: unknown },
  before: Activity,
): Errors {
  const edited = new Set(Object.keys(patch));
  if ('profileType' in patch || 'chosenGender' in patch) edited.add('gender');
  if (patch.activity && patch.activity.regions !== before.regions)
    edited.add('regions');
  if (patch.activity && patch.activity.slots !== before.slots)
    edited.add('slots');
  return Object.fromEntries(
    Object.entries(errors).filter(([field]) => !edited.has(field)),
  ) as Errors;
}
