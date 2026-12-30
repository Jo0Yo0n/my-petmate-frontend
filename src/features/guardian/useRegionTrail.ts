import { useState } from 'react';
import type { Region } from '@/api/regions';
import { useRegions } from './useRegions';

/**
 * 지금 보고 있는 상위 지역. (시·도 → 시·군·구)
 * 시·도는 고르기 전이면 첫 번째 것을 보여 준다. 고른 동네는 폼이 갖는다.
 */
export function useRegionTrail() {
  const [chosenSido, setSido] = useState<Region>();
  const [sgg, setSgg] = useState<Region>();
  const sidos = useRegions(undefined, true);
  const sido = chosenSido ?? sidos.data?.[0];
  const parent = sgg ?? sido;
  const children = useRegions(parent?.id, parent !== undefined);
  return {
    sidos: sidos.data ?? [],
    sido,
    sgg,
    // 시·도를 아직 못 받았으면 그 상태가 곧 목록의 상태다.
    list: parent ? children : sidos,
    openSido: (id: string) => {
      setSido(sidos.data?.find((region) => region.id === id));
      setSgg(undefined);
    },
    openSgg: setSgg,
    closeSgg: () => setSgg(undefined),
  };
}
