import { expect, test } from '@jest/globals';
import type { components } from '@/api/openapi';
import {
  buildUpdateRequest,
  formFromGuardian,
} from '@/features/guardian/editForm';

type Guardian = components['schemas']['Guardian'];

const base: Omit<Guardian, 'profileType' | 'gender'> = {
  id: 'g1',
  email: 'a@example.com',
  status: 'active',
  nickname: '새보리',
  photoUrl: null,
  discoveryStatus: 'searching',
  activityRegions: [
    {
      id: 'r1',
      path: [
        { level: 'sido', name: '서울특별시' },
        { level: 'sgg', name: '강남구' },
        { level: 'umd', name: '개포동' },
      ],
    },
  ],
  availableTimeSlots: [
    { dayOfWeek: 'sat', startTime: '10:00', endTime: '12:00' },
  ],
};

const individual = (gender: 'female' | 'male') =>
  ({ ...base, profileType: 'individual', gender }) satisfies Guardian;
const couple = (gender: 'female' | 'male' | null) =>
  ({ ...base, profileType: 'couple', gender }) satisfies Guardian;

test('서버 지역 경로는 이름 목록으로 바뀌어 처음 값이 된다', () => {
  const form = formFromGuardian(individual('female'));
  expect(form.activity.regions).toEqual([
    { id: 'r1', path: ['서울특별시', '강남구', '개포동'] },
  ]);
  expect(form.nickname).toBe('새보리');
});

test('저장된 시간은 겹치는 시간대로 맞춰 처음 값이 된다', () => {
  expect(formFromGuardian(individual('female')).activity.slots).toEqual([
    { dayOfWeek: 'sat', startTime: '09:00', endTime: '12:00' },
  ]);
});

test('개인 요청은 저장된 성별을 같은 값으로 보낸다', () => {
  const guardian = individual('female');
  const form = { ...formFromGuardian(guardian), chosenGender: 'male' as const };
  expect(buildUpdateRequest(form, guardian)).toMatchObject({
    profileType: 'individual',
    gender: 'female',
    activityRegionIds: ['r1'],
  });
});

test('성별이 없는 계정이 개인으로 바꾸면 고른 성별을 보낸다', () => {
  const guardian = couple(null);
  const form = {
    ...formFromGuardian(guardian),
    profileType: 'individual' as const,
    chosenGender: 'male' as const,
  };
  expect(buildUpdateRequest(form, guardian)).toMatchObject({
    profileType: 'individual',
    gender: 'male',
  });
});

test('성별을 고르지 않은 개인 요청은 만들어지지 않는다', () => {
  const guardian = couple(null);
  const form = {
    ...formFromGuardian(guardian),
    profileType: 'individual' as const,
  };
  expect(buildUpdateRequest(form, guardian)).toBeUndefined();
});

test('커플 요청에는 성별이 없다', () => {
  const guardian = couple('female');
  const request = buildUpdateRequest(formFromGuardian(guardian), guardian);
  expect(request).toMatchObject({ profileType: 'couple' });
  expect(request).not.toHaveProperty('gender');
});

test('쉬는 중이면 지역·시간을 요청에 넣지 않는다', () => {
  const guardian = individual('female');
  const form = {
    ...formFromGuardian(guardian),
    discoveryStatus: 'paused' as const,
  };
  const request = buildUpdateRequest(form, guardian);
  expect(request).not.toHaveProperty('activityRegionIds');
  expect(request).not.toHaveProperty('availableTimeSlots');
});

test('요청에 status·email·비밀번호가 들어가지 않는다', () => {
  const guardian = individual('female');
  const request = buildUpdateRequest(formFromGuardian(guardian), guardian);
  expect(Object.keys(request ?? {}).sort()).toEqual([
    'activityRegionIds',
    'availableTimeSlots',
    'discoveryStatus',
    'gender',
    'nickname',
    'profileType',
  ]);
});
