import { apiRequest } from './client';
import type { components } from './openapi';

export type Region = components['schemas']['Region'];

function isRegion(value: unknown): value is Region {
  if (typeof value !== 'object' || value === null) return false;
  const region = value as Record<string, unknown>;
  return (
    typeof region.id === 'string' &&
    typeof region.name === 'string' &&
    (region.level === 'sido' ||
      region.level === 'sgg' ||
      region.level === 'umd')
  );
}

/**
 * GET /api/regions. 로그인 없이 부르는 공개 API다.
 * parentId가 없으면 시·도를 받는다. 실패하면 undefined다.
 */
export async function fetchRegions(
  parentId: string | undefined,
  signal: AbortSignal,
): Promise<Region[] | undefined> {
  const query = parentId ? `?parentId=${encodeURIComponent(parentId)}` : '';
  const result = await apiRequest(`/api/regions${query}`, { signal });
  if (result.kind !== 'success') return;
  const items = (result.data as { items?: unknown } | null)?.items;
  if (Array.isArray(items) && items.every(isRegion)) return items;
}
