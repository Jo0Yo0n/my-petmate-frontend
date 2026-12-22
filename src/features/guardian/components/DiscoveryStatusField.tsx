import { Choices } from '@/components/Choices';
import type { DiscoveryStatus } from '@/domain/guardian/types';

// 가입과 내 정보 수정이 같은 선택지를 쓴다.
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
    <Choices<DiscoveryStatus>
      label="메이트 찾기 상태"
      layout="discovery"
      options={[
        ['searching', '찾는 중', 'sun', '추천과 새로운 관심 보내기'],
        ['paused', '쉬는 중', 'moon', '기존 관심·대화·약속은 유지'],
      ]}
      value={value}
      onChange={onChange}
      error={error}
    />
  );
}
