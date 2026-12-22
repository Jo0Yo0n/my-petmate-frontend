import { useQuery } from '@tanstack/react-query';
import { fetchRegions, regionKeys } from '@/api/regions';

// 지역 목록은 거의 바뀌지 않는다. 하루 동안 다시 요청하지 않는다.
const DAY = 24 * 60 * 60 * 1000;

/** GET /api/regions. parentId의 하위 지역. enabled가 false면 요청하지 않는다. */
export function useRegions(parentId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: regionKeys.children(parentId),
    queryFn: ({ signal }) => fetchRegions(parentId, signal),
    enabled,
    staleTime: DAY,
    gcTime: DAY,
  });
}
