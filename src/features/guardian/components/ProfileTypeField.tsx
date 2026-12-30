import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ChoiceTile } from '@/components/ChoiceTile';
import type { Gender, ProfileType } from '@/domain/guardian/types';
import { GuardianArt } from './GuardianArt';

const types: [ProfileType, string][] = [
  ['individual', '개인'],
  ['couple', '커플'],
  ['family', '가족'],
];
const ART_WIDTH = 96;

// 가입과 내 정보 수정이 같은 선택지를 쓴다.
export function ProfileTypeField({
  value,
  gender,
  onChange,
  error,
}: {
  value: ProfileType | undefined;
  /** 개인 그림을 고른 성별에 맞춘다. */
  gender?: Gender | null;
  onChange: (profileType: ProfileType) => void;
  error?: string;
}) {
  return (
    <ChoiceGroup label="보호자 유형" hideLabel row error={error}>
      {types.map(([type, label]) => (
        <ChoiceTile
          key={type}
          role="radio"
          label={label}
          selected={value === type}
          onPress={() => onChange(type)}
        >
          <GuardianArt type={type} gender={gender} width={ART_WIDTH} />
        </ChoiceTile>
      ))}
    </ChoiceGroup>
  );
}
