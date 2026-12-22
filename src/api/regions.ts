import { apiRequest } from './client';
import { isRecord } from './isRecord';
import type { components } from './openapi';

export type Region = components['schemas']['Region'];

function isRegion(value: unknown): value is Region {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    (value.level === 'sido' || value.level === 'sgg' || value.level === 'umd')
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
