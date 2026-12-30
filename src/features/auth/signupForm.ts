import type {
  Activity,
  DiscoveryStatus,
  Gender,
  ProfileType,
} from '@/domain/guardian/types';
import type { FormField } from '@/domain/guardian/fieldErrors';
import { validateProfile } from '@/domain/guardian/validation';
import {
  normalizeEmail,
  validateConfirmation,
  validateEmail,
  validateSignupPassword,
} from './credentials';
import type { SignupRequest } from './signup';

export type SignupForm = {
  nickname: string;
  email: string;
  password: string;
  confirmation: string;
  profileType: ProfileType | undefined;
  gender: Gender | undefined;
  discoveryStatus: DiscoveryStatus | undefined;
  activity: Activity;
};
export type SignupErrors = Partial<Record<FormField | 'confirmation', string>>;

export const emptySignupForm: SignupForm = {
  nickname: '',
  email: '',
  password: '',
  confirmation: '',
  profileType: undefined,
  gender: undefined,
  discoveryStatus: undefined,
  activity: { regions: [], slots: [] },
};

export type SignupStep = 1 | 2 | 3 | 4;

const stepFields: Record<SignupStep, (keyof SignupErrors)[]> = {
  1: ['nickname', 'email', 'password', 'confirmation'],
  2: ['profileType', 'gender', 'discoveryStatus'],
  3: ['regions'],
  4: ['slots'],
};

/** 그 단계의 칸만 검사한다. 고칠 것이 없는 칸도 undefined로 돌려줘 앞의 오류를 지울 수 있다. */
export function stepErrors(form: SignupForm, step: SignupStep): SignupErrors {
  const all: SignupErrors = {
    ...validateProfile(form),
    email: validateEmail(form.email),
    password: validateSignupPassword(form.password),
    confirmation: validateConfirmation(form.password, form.confirmation),
  };
  return Object.fromEntries(
    stepFields[step].map((field) => [field, all[field]]),
  );
}

/** 나중에 찾기를 고르면 동네와 산책 시간을 묻지 않는다. 고르기 전에는 네 단계다. */
export function lastStep(form: SignupForm): SignupStep {
  return form.discoveryStatus === 'paused' ? 2 : 4;
}

/** 칸을 고치면 그 칸의 오류를 지울 때 쓴다. */
export function errorsAfter(
  errors: SignupErrors,
  patch: Partial<SignupForm>,
): SignupErrors {
  const next = { ...errors };
  for (const field of Object.keys(patch) as (keyof SignupForm)[]) {
    if (field !== 'activity') delete next[field];
  }
  if (patch.profileType) delete next.gender;
  if (patch.activity?.regions) delete next.regions;
  if (patch.activity?.slots) delete next.slots;
  return next;
}

/**
 * 가입 요청을 만든다. 필수값이 비었으면 undefined다. (검사를 먼저 통과해야 한다)
 * 쉬는 중이면 화면에 없는 지역·시간을 보내지 않는다. 서버는 생략을 허용한다.
 * 커플·가족은 성별을 보내지 않는다. 비밀번호 확인 값은 보내지 않는다.
 */
export function toSignupRequest(form: SignupForm): SignupRequest | undefined {
  const { profileType, gender, discoveryStatus } = form;
  if (!profileType || !discoveryStatus) return undefined;
  const common = {
    nickname: form.nickname,
    email: normalizeEmail(form.email),
    password: form.password,
    discoveryStatus,
    ...(discoveryStatus === 'searching' && {
      activityRegionIds: form.activity.regions.map(({ id }) => id),
      availableTimeSlots: form.activity.slots,
    }),
  };
  if (profileType !== 'individual') return { ...common, profileType };
  return gender ? { ...common, profileType, gender } : undefined;
}
