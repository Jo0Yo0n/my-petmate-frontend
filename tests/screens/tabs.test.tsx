import { expect, jest, test } from '@jest/globals';
import { router } from 'expo-router';
import { act } from 'react-test-renderer';
import { ok, openApp, answers, requests } from './app';
import {
  flush,
  input,
  loginResponse,
  press,
  screen,
  text,
  waitFor,
} from './helpers';

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'when-unlocked-this-device-only',
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

const selectedTabs = () =>
  screen.root
    .findAll(
      (node) =>
        typeof node.type === 'string' &&
        node.props.accessibilityRole === 'tab' &&
        node.props.accessibilityState?.selected === true,
    )
    .map((node) => node.props.accessibilityLabel);
const meRequests = () =>
  requests.filter((path) => path === '/api/guardians/me').length;

test('로그인하면 추천 탭으로 간다', async () => {
  await openApp();
  input('이메일', 'mate@example.com');
  input('비밀번호', 'Pass123!');
  await act(async () => press('로그인'));

  await waitFor(() => expect(selectedTabs()).toEqual(['추천']));
  expect(text()).not.toContain('비밀번호');
});

test('준비 중인 탭은 서버를 부르지 않는다', async () => {
  await openApp({ stored: 'fixture-stored' });
  const before = requests.length;
  for (const tab of ['매칭', '내 반려견', '추천']) {
    press(tab);
    await flush();
    expect(selectedTabs()).toEqual([tab]);
    expect(text()).toContain('준비하고 있어요');
  }
  expect(requests).toHaveLength(before);
});

test('내 정보로 돌아오면 오래된 정보만 다시 조회한다', async () => {
  await openApp({ stored: 'fixture-stored' });
  press('내 정보');
  await flush();
  const before = meRequests();
  press('추천');
  press('내 정보');
  await flush();
  expect(meRequests()).toBe(before);

  press('추천');
  await flush();
  // staleTime(60초)이 지난 뒤 돌아온다.
  const now = Date.now();
  jest.spyOn(Date, 'now').mockReturnValue(now + 61_000);
  answers['/api/guardians/me'] = () =>
    ok({ ...loginResponse.guardian, nickname: '새 닉네임' });
  press('내 정보');
  await waitFor(() => expect(text()).toContain('새 닉네임'));
  expect(meRequests()).toBe(before + 1);
});

test('수정 화면에서는 하단 탭을 숨기고 뒤로 가면 내 정보로 돌아온다', async () => {
  await openApp({ stored: 'fixture-stored' });
  press('내 정보');
  press('수정');
  await flush();
  expect(text()).toContain('내 정보 수정');
  act(() => router.back());
  await flush();
  expect(text()).not.toContain('내 정보 수정');
  expect(selectedTabs()).toEqual(['내 정보']);
});
