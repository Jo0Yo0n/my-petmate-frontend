import { Choices } from '@/components/Choices';
import type { ProfileType } from '@/domain/guardian/types';

// 가입과 내 정보 수정이 같은 선택지를 쓴다.
export function ProfileTypeField({
  value,
  onChange,
  error,
}: {
  value: ProfileType | undefined;
  onChange: (profileType: ProfileType) => void;
  error?: string;
}) {
  return (
    <Choices<ProfileType>
      label="보호자 유형"
      options={[
        ['individual', '개인', 'user', '개인 보호자'],
        ['couple', '커플', 'users', '커플 보호자'],
        ['family', '가족', 'house', '가족 보호자'],
      ]}
      value={value}
      onChange={onChange}
      error={error}
    />
  );
}
