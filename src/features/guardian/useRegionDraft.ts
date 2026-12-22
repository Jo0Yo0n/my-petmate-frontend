import { useState } from 'react';
import type { Region } from '@/api/regions';
import type { SelectedRegion } from '@/domain/guardian/types';

const MAX_REGIONS = 3;

/**
 * 시트 안에서 고르는 중인 값. 완료 전에는 폼 값을 바꾸지 않는다.
 * trail은 지금 보고 있는 상위 지역 경로다. (시·도 → 시·군·구)
 */
export function useRegionDraft(initial: SelectedRegion[]) {
  const [trail, setTrail] = useState<Region[]>([]);
  const [draft, setDraft] = useState(initial);
  const [limitError, setLimitError] = useState('');

  function choose(region: Region) {
    if (region.level !== 'umd') {
      setTrail([...trail, region]);
      return;
    }
    if (draft.some((item) => item.id === region.id)) {
      setDraft(draft.filter((item) => item.id !== region.id));
      setLimitError('');
    } else if (draft.length < MAX_REGIONS) {
      const path = [...trail.map((parent) => parent.name), region.name];
      setDraft([...draft, { id: region.id, path }]);
      setLimitError('');
    } else {
      setLimitError(
        '최대 3곳까지 선택할 수 있어요. 선택한 동네를 해제해 주세요.',
      );
    }
  }

  return {
    trail,
    step: trail.length,
    parentId: trail.at(-1)?.id,
    draft,
    limitError,
    choose,
    goToStep: (index: number) => setTrail(trail.slice(0, index)),
  };
}
