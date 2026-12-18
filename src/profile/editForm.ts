import type { components } from '../api/openapi';
import type { Activity } from '../components/SignupActivityFields';

type Guardian = components['schemas']['Guardian'];
export type GuardianUpdateRequest =
  components['schemas']['GuardianUpdateRequest'];
export type ProfileType = Guardian['profileType'];
export type Gender = components['schemas']['Gender'];
export type DiscoveryStatus = Guardian['discoveryStatus'];

export type EditForm = {
  nickname: string;
  profileType: ProfileType;
  // 서버에 성별이 없을 때만 사용자가 고른다. 있으면 서버 값을 그대로 쓴다.
  chosenGender: Gender | undefined;
  discoveryStatus: DiscoveryStatus;
  activity: Activity;
};

/** 서버의 /me 값을 수정 화면의 처음 값으로 바꾼다. 지역 path는 이름 목록이 된다. */
export function formFromGuardian(guardian: Guardian): EditForm {
  return {
    nickname: guardian.nickname,
    profileType: guardian.profileType,
    chosenGender: undefined,
    discoveryStatus: guardian.discoveryStatus,
    activity: {
      regions: guardian.activityRegions.map(({ id, path }) => ({
        id,
        path: path.map(({ name }) => name),
      })),
      slots: guardian.availableTimeSlots.map((slot) => ({ ...slot })),
    },
  };
}

/** 이 계정의 성별이 이미 저장되어 있으면 그 값을 돌려준다. */
export function savedGender(guardian: Guardian): Gender | null {
  return guardian.gender;
}

/**
 * 수정 요청을 만든다. PATCH라도 유형별 필수값을 모두 담는다.
 * 쉬는 중이면 지역·시간을 보내지 않는다. 서버가 기존 값을 유지한다.
 * 개인인데 보낼 성별이 없으면 undefined다.
 */
export function buildUpdateRequest(
  form: EditForm,
  guardian: Guardian,
): GuardianUpdateRequest | undefined {
  const common = {
    discoveryStatus: form.discoveryStatus,
    nickname: form.nickname,
    ...(form.discoveryStatus === 'searching' && {
      activityRegionIds: form.activity.regions.map(({ id }) => id),
      availableTimeSlots: form.activity.slots,
    }),
  };
  if (form.profileType === 'individual') {
    const gender = savedGender(guardian) ?? form.chosenGender;
    if (!gender) return undefined;
    return { ...common, profileType: 'individual', gender };
  }
  // 커플·가족은 성별을 보내지 않는다.
  return { ...common, profileType: form.profileType };
}
