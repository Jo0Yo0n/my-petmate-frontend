import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ChoiceTile } from '@/components/ChoiceTile';
import type { DiscoveryStatus } from '@/domain/guardian/types';

/** 가입할 때 산책 친구를 바로 찾을지 묻는다. */
export function DiscoveryStatusField({
  value,
  onChange,
  error,
}: {
  value: DiscoveryStatus | undefined;
  onChange: (discoveryStatus: DiscoveryStatus) => void;
  error?: string;
}) {
  return (
    <ChoiceGroup label="산책 친구를 지금 찾을까요?" error={error}>
      <ChoiceTile
        role="radio"
        label="네, 바로 찾을게요"
        description="이어서 동네와 시간을 골라요"
        selected={value === 'searching'}
        onPress={() => onChange('searching')}
      />
      <ChoiceTile
        role="radio"
        label="나중에 찾을게요"
        description="지금 가입하고, 내 정보에서 켤 수 있어요"
        selected={value === 'paused'}
        onPress={() => onChange('paused')}
      />
    </ChoiceGroup>
  );
}
