import { expect, jest, test } from '@jest/globals';
import { router, useLocalSearchParams } from 'expo-router';
import LegalScreen from '@/app/legal/[doc]';
import { mount, press, text } from './helpers';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
  useLocalSearchParams: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-secure-store', () => ({}));

const open = (doc: string) => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ doc });
  mount(<LegalScreen />);
};

test.each([
  ['terms', '이용약관', '제10조 (금지행위)'],
  ['consent', '개인정보 수집·이용 동의', '동의를 거부할 권리'],
  ['privacy', '개인정보 처리방침', '제6조 (파기)'],
])('로그인하지 않아도 %s 문서를 보고 뒤로 간다', (doc, title, heading) => {
  open(doc);
  expect(text()).toContain(title);
  expect(text()).toContain(heading);
  // 운영자가 채울 자리는 지어내지 않고, 표시용 괄호는 화면에 남기지 않는다.
  expect(text()).not.toMatch(/\[\[[가-힣]/);
  press('뒤로');
  expect(router.back).toHaveBeenCalledTimes(1);
});

test('수집·이용 동의 아래에서 처리방침을 연다', () => {
  open('consent');
  press('개인정보 처리방침 보기');
  expect(router.push).toHaveBeenCalledWith('/legal/privacy');
});

test('모르는 문서면 앞 화면으로 돌아간다', () => {
  open('unknown');
  expect(router.back).toHaveBeenCalledTimes(1);
});
