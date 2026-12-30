import { expect, jest, test } from '@jest/globals';
import { router, useIsFocused } from 'expo-router';
import { act } from 'react-test-renderer';
import SignupScreen from '@/app/signup';
import { flush, input, mount, press, screen, text } from './helpers';
import { tap } from '../components/touch';

jest.mock('expo-router', () => ({
  Redirect: () => null,
  Stack: { Screen: () => null },
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
  useIsFocused: jest.fn(() => true),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(() => new Promise(() => {})),
}));

const TITLE = '가입하기 전에 확인해 주세요';
const items = [
  '필수, 만 14세 이상이에요',
  '필수, 이용약관에 동의해요',
  '필수, 개인정보 수집과 이용에 동의해요',
];
const checked = (label: string) =>
  screen.root.findAll(
    (node) =>
      typeof node.type === 'string' && node.props.accessibilityLabel === label,
  )[0].props.accessibilityState.checked;
const isOpen = () =>
  screen.root.findAllByProps({ accessibilityLabel: items[0] }).length > 0;

function openSheet() {
  mount(<SignupScreen />);
  input('닉네임', '산책 친구');
  input('이메일', 'mate@example.com');
  input('비밀번호', 'Pass123!');
  input('비밀번호 확인', 'Pass123!');
  press('다음');
}

test('계정 칸에 오류가 있으면 동의 시트를 열지 않는다', () => {
  mount(<SignupScreen />);
  press('다음');
  expect(isOpen()).toBe(false);
});

test('세 항목을 모두 고르기 전에는 계속할 수 없다', () => {
  openSheet();
  expect(text()).toContain(TITLE);
  items.slice(0, 2).forEach((item) => press(item));
  tap(screen, '동의하고 계속하기');
  expect(text()).not.toContain('누구와 산책하나요?');
  press(items[2]);
  expect(checked('모두 동의할게요')).toBe(true);
  tap(screen, '동의하고 계속하기');
  expect(text()).toContain('누구와 산책하나요?');
});

test('모두 동의를 누르면 셋이 모두 골라지고 다시 누르면 풀린다', () => {
  openSheet();
  press(items[1]);
  press('모두 동의할게요');
  expect(items.map(checked)).toEqual([true, true, true]);
  press('모두 동의할게요');
  expect(items.map(checked)).toEqual([false, false, false]);
});

test('약관을 보고 돌아오면 고른 항목이 남아 있다', async () => {
  jest.useFakeTimers();
  openSheet();
  press(items[0]);
  press('이용약관 보기');
  expect(router.push).toHaveBeenCalledWith('/legal/terms');
  expect(checked(items[1])).toBe(false);
  // 문서가 앞에 있는 동안에는 시트를 내린다.
  jest.mocked(useIsFocused).mockReturnValue(false);
  input('닉네임', '산책 친구');
  act(() => jest.advanceTimersByTime(500));
  expect(isOpen()).toBe(false);
  jest.mocked(useIsFocused).mockReturnValue(true);
  input('닉네임', '산책 친구들');
  expect(checked(items[0])).toBe(true);
  expect(checked(items[1])).toBe(false);
  jest.useRealTimers();
  await flush();
});

test('시트를 닫거나 단계를 돌아와도 고른 항목이 남아 있다', () => {
  openSheet();
  press('모두 동의할게요');
  press('동의하고 계속하기');
  press('뒤로');
  press('다음');
  expect(items.map(checked)).toEqual([true, true, true]);
});
