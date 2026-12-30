// 규칙의 기준은 서버 openapi.yaml이다. 여기 검사는 안내용이고 최종 판단은 서버가 한다.
import type { Activity, DiscoveryStatus, Gender, ProfileType } from './types';

export const NICKNAME_HELP = '한글, 영문, 숫자로 2~20자';

export function validateNickname(nickname: string) {
  if (!nickname) return '닉네임을 입력해 주세요.';
  if (nickname.length < 2 || nickname.length > 20) return '2~20자로 써 주세요.';
  if (!/^[a-zA-Z가-힣0-9 ]+$/.test(nickname))
    return '한글, 영문, 숫자만 쓸 수 있어요.';
  if (!/^[^ ]+( [^ ]+)*$/.test(nickname))
    return '띄어쓰기는 가운데에 한 칸씩만 돼요.';
}

export type ProfileField =
  | 'nickname'
  | 'profileType'
  | 'gender'
  | 'discoveryStatus'
  | 'regions'
  | 'slots';
export type ProfileErrors = Partial<Record<ProfileField, string>>;

/**
 * 가입과 내 정보 수정이 같은 문구로 하는 보호자 정보 검사다.
 * gender는 보낼 성별이다. 수정에서는 저장된 성별이 있으면 그 값이다.
 */
export function validateProfile(profile: {
  nickname: string;
  profileType: ProfileType | undefined;
  gender: Gender | null | undefined;
  discoveryStatus: DiscoveryStatus | undefined;
  activity: Activity;
}): ProfileErrors {
  // 쉬는 중이면 지역·시간을 보내지 않으므로 검사하지 않는다.
  const paused = profile.discoveryStatus === 'paused';
  return {
    nickname: validateNickname(profile.nickname),
    profileType: profile.profileType
      ? undefined
      : '누구와 산책하는지 골라 주세요.',
    gender:
      profile.profileType === 'individual' && !profile.gender
        ? '성별을 골라 주세요.'
        : undefined,
    discoveryStatus: profile.discoveryStatus
      ? undefined
      : '지금 찾을지 골라 주세요.',
    regions:
      paused || profile.activity.regions.length
        ? undefined
        : '동네를 한 곳 이상 골라 주세요.',
    slots:
      paused || profile.activity.slots.length
        ? undefined
        : '산책 시간을 한 칸 이상 골라 주세요.',
  };
}

export function hasErrors(errors: Record<string, string | undefined>) {
  return Object.values(errors).some(Boolean);
}
