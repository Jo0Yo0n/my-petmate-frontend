// 규칙의 기준은 서버 openapi.yaml이다. 여기 검사는 안내용이고 최종 판단은 서버가 한다.
import type { Activity, DiscoveryStatus, Gender, ProfileType } from './types';

export function validateNickname(nickname: string) {
  if (!nickname) return '닉네임을 입력해 주세요.';
  if (nickname.length < 2 || nickname.length > 20)
    return '닉네임은 2~20자로 입력해 주세요.';
  if (!/^[a-zA-Z가-힣0-9]+( [a-zA-Z가-힣0-9]+)*$/.test(nickname))
    return '한글·영문·숫자만 쓸 수 있어요. 공백은 가운데에 한 칸씩만 돼요.';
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
      : '보호자 유형을 선택해 주세요.',
    gender:
      profile.profileType === 'individual' && !profile.gender
        ? '성별을 선택해 주세요.'
        : undefined,
    discoveryStatus: profile.discoveryStatus
      ? undefined
      : '메이트 찾기 상태를 선택해 주세요.',
    regions:
      paused || profile.activity.regions.length
        ? undefined
        : '활동 지역을 1곳 이상 선택해 주세요.',
    slots:
      paused || profile.activity.slots.length
        ? undefined
        : '활동 가능한 시간을 1개 이상 추가해 주세요.',
  };
}

export function hasErrors(errors: Record<string, string | undefined>) {
  return Object.values(errors).some(Boolean);
}
