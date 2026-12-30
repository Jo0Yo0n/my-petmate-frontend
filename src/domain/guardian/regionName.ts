import type { SelectedRegion } from './types';

/** 동 이름만 쓴다. 함께 고른 동네에 이름이 같은 곳이 있으면 전체 경로를 쓴다. */
export function regionName(
  { path }: SelectedRegion,
  among: readonly SelectedRegion[],
) {
  const name = path[path.length - 1];
  const same = among.filter((region) => region.path.at(-1) === name);
  return same.length > 1 ? path.join(' ') : name;
}
