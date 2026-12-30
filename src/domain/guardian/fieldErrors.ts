import type { components } from '@/api/openapi';
import type { ProfileField } from './validation';

type FieldError = components['schemas']['FieldError'];
export type FormField = ProfileField | 'email' | 'password';

// 서버 요청 필드 이름 → 화면 입력 이름
const formFields: Partial<Record<string, FormField>> = {
  nickname: 'nickname',
  email: 'email',
  password: 'password',
  profileType: 'profileType',
  gender: 'gender',
  discoveryStatus: 'discoveryStatus',
  activityRegionIds: 'regions',
  availableTimeSlots: 'slots',
};

/**
 * 서버 fieldErrors를 화면 입력별 문구로 바꾼다.
 * 필드 이름은 "activityRegionIds[0]"처럼 올 수 있어 앞부분만 본다.
 */
export function toFormErrors(fieldErrors: FieldError[]) {
  const errors: Partial<Record<FormField, string>> = {};
  for (const { field, reason } of fieldErrors) {
    const key = formFields[field.split(/[[.]/)[0]];
    if (key) errors[key] = reason;
  }
  return errors;
}
