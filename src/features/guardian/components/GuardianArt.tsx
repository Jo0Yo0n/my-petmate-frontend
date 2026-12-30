import { Image } from 'react-native';
import type { Gender, ProfileType } from '@/domain/guardian/types';

const arts = {
  individual: require('../../../../assets/icons/walk-individual.png'),
  individualMale: require('../../../../assets/icons/walk-individual-male.png'),
  couple: require('../../../../assets/icons/walk-couple.png'),
  family: require('../../../../assets/icons/walk-family.png'),
};
const RATIO = 480 / 304;

/** 보호자 유형 그림. 뜻은 늘 옆의 글자가 알리므로 화면 읽기에서는 뺀다. */
export function GuardianArt({
  type,
  gender,
  width,
}: {
  type: ProfileType;
  gender?: Gender | null;
  width: number;
}) {
  const name =
    type === 'individual' && gender === 'male' ? 'individualMale' : type;
  return (
    <Image
      source={arts[name]}
      accessible={false}
      resizeMode="contain"
      style={{ width, maxWidth: '100%', aspectRatio: RATIO }}
    />
  );
}
