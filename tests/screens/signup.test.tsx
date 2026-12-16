import { expect, jest, test } from '@jest/globals';
import { router } from 'expo-router';
import { act } from 'react-test-renderer';
import { Alert, Modal, TextInput } from 'react-native';
import SignupScreen from '../../src/app/signup';
import LoginScreen from '../../src/app/login';
import { Spinner } from '../../src/components/Spinner';
import {
  flush,
  input,
  mockRegionFetch,
  mount,
  press,
  screen,
  text,
} from './helpers';

jest.mock('expo-router', () => ({
  Redirect: jest.fn(() => null),
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'when-unlocked-this-device-only',
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(() => new Promise(() => {})),
  deleteItemAsync: jest.fn(),
}));

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

test('필수 입력 오류와 개인 성별을 조건부로 표시한다', () => {
  mount(<SignupScreen />);
  expect(
    screen.root
      .findAllByProps({ accessibilityRole: 'radio' })
      .every((node) => !node.props.accessibilityState.checked),
  ).toBe(true);
  press('회원가입');
  expect(text()).toContain('닉네임을 입력해 주세요.');
  expect(text()).toContain('보호자 유형을 선택해 주세요.');
  press('개인');
  press('회원가입');
  expect(text()).toContain('성별을 선택해 주세요.');
  press('커플');
  expect(text()).not.toContain('성별을 선택해 주세요.');
  expect(
    screen.root.findAllByProps({ accessibilityLabel: '여성' }),
  ).toHaveLength(0);
});

test('비밀번호 원문을 비교하고 버튼과 키보드가 같은 검증을 사용한다', () => {
  jest.useFakeTimers();
  const alert = jest.spyOn(Alert, 'alert');
  mount(<SignupScreen />);
  input('닉네임', '산책친구');
  input('이메일', 'mate@example.com');
  input('비밀번호', 'Pass123! ');
  input('비밀번호 확인', 'Pass123!');
  press('가족');
  press('쉬는 중');
  press('회원가입');
  expect(text()).toContain('비밀번호가 일치하지 않아요.');
  expect(alert).not.toHaveBeenCalled();
  input('비밀번호 확인', 'Pass123! ');
  act(() =>
    screen.root
      .findAllByType(TextInput)
      .find((node) => node.props.accessibilityLabel === '비밀번호 확인')!
      .props.onSubmitEditing(),
  );
  act(() => jest.advanceTimersByTime(800));
  expect(alert).toHaveBeenCalledWith(
    '회원가입 준비 중',
    expect.stringContaining('아직 가입 요청은 전송되지 않아요'),
  );
});

test('로그인에서 가입으로 이동하고 돌아오며 직접 진입에서도 로그인으로 이동한다', () => {
  mount(<LoginScreen />);
  press('회원가입 →');
  expect(router.push).toHaveBeenCalledWith('/signup');
  act(() => screen.unmount());
  mount(<SignupScreen />);
  press('로그인');
  expect(router.back).toHaveBeenCalledTimes(1);
  jest.mocked(router.canGoBack).mockReturnValue(false);
  press('← 로그인으로');
  expect(router.replace).toHaveBeenCalledWith('/login');
});

const count = (label: string) =>
  screen.root.findAllByProps({ accessibilityLabel: label }).length;

async function choose(...labels: string[]) {
  for (const label of labels) {
    press(label);
    await flush();
  }
}

test('지역을 공개 API에서 골라 추가하고 삭제한다', async () => {
  const fetchMock = mockRegionFetch();
  mount(<SignupScreen />);
  await choose('산책 지역 선택', '서울특별시', '마포구', '망원동');
  press('지역 선택 완료');
  expect(text()).toContain('망원동');
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    'http://localhost:8080/api/regions',
    'http://localhost:8080/api/regions?parentId=seoul',
    'http://localhost:8080/api/regions?parentId=mapo',
  ]);
  press('망원동 삭제');
  expect(count('망원동 삭제')).toBe(0);
});

test('지역 조회에 실패하면 다시 시도할 수 있다', async () => {
  const fetchMock = mockRegionFetch();
  fetchMock.mockRejectedValueOnce(new Error('offline'));
  mount(<SignupScreen />);
  await choose('산책 지역 선택');
  expect(text()).toContain('지역을 불러오지 못했어요.');
  await choose('다시 시도');
  expect(count('서울특별시')).toBeGreaterThan(0);
});

test('상위 지역을 바꾸면 늦게 온 이전 응답은 버린다', async () => {
  const fetchMock = mockRegionFetch();
  mount(<SignupScreen />);
  await choose('산책 지역 선택');
  let resolve!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  await choose('서울특별시', '시·도 단계');
  await act(async () =>
    resolve(
      new Response(
        JSON.stringify({
          items: [{ id: 'late', name: '늦은구', level: 'sgg' }],
        }),
      ),
    ),
  );
  await flush();
  expect(text()).not.toContain('늦은구');
  expect(count('서울특별시')).toBeGreaterThan(0);
});

test('지역 선택은 최대 3곳이며 취소하면 확정한 지역을 유지한다', async () => {
  mockRegionFetch();
  mount(<SignupScreen />);
  await choose('산책 지역 선택', '서울특별시', '마포구');
  await choose('망원동', '연남동', '합정동', '서교동');
  expect(text()).toContain('최대 3곳까지 선택할 수 있어요.');
  press('지역 선택 완료');
  expect(count('망원동 삭제')).toBeGreaterThan(0);
  expect(count('서교동 삭제')).toBe(0);
  await choose('산책 지역 선택', '서울특별시', '마포구', '망원동');
  press('지역 선택 닫기');
  expect(count('망원동 삭제')).toBeGreaterThan(0);
});

test('시간을 추가·삭제하고 겹치는 시간은 입력을 유지한다', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mount(<SignupScreen />);
  press('월요일');
  press('추가하기');
  expect(count('09:00 12:00 시간 삭제')).toBeGreaterThan(0);
  press('월요일');
  press('추가하기');
  expect(alert).toHaveBeenLastCalledWith(
    '활동 시간을 확인해 주세요',
    '같은 요일의 시간이 겹치지 않게 설정해 주세요.',
  );
  expect(
    screen.root.findAllByProps({ accessibilityLabel: '월요일' })[0].props
      .accessibilityState.checked,
  ).toBe(true);
  press('09:00 12:00 시간 삭제');
  expect(count('09:00 12:00 시간 삭제')).toBe(0);
});

test('요일별 시간이 21개를 넘으면 추가하지 않는다', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mount(<SignupScreen />);
  const addEveryDay = (start: string, end: string) => {
    ['월', '화', '수', '목', '금', '토', '일'].forEach((day) =>
      press(`${day}요일`),
    );
    input('시작 시간', start);
    input('종료 시간', end);
    press('추가하기');
  };
  addEveryDay('01:00', '02:00');
  addEveryDay('03:00', '04:00');
  addEveryDay('23:00', '24:00');
  expect(alert).not.toHaveBeenCalled();
  addEveryDay('05:00', '06:00');
  expect(alert).toHaveBeenCalledWith(
    '활동 시간을 확인해 주세요',
    '요일별 시간은 21개까지 추가할 수 있어요.',
  );
  expect(count('05:00 06:00 시간 삭제')).toBe(0);
});

function fillSignupSubmissionForm() {
  mount(<SignupScreen />);
  input('이메일', 'mate@example.com');
  input('비밀번호', 'Pass123!');
  input('닉네임', '산책친구');
  input('비밀번호 확인', 'Pass123!');
  press('가족');
  press('쉬는 중');
}

test('회원가입 제출 중 공통 오버레이와 버튼 비활성을 표시하고 중복 제출을 막는다', () => {
  jest.useFakeTimers();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  fillSignupSubmissionForm();
  const nativeModalCount = screen.root.findAllByType(Modal).length;
  const button = () =>
    screen.root.findAllByProps({ accessibilityLabel: '회원가입' })[0];
  const keyboardSubmit = screen.root
    .findAllByType(TextInput)
    .find((node) => node.props.accessibilityLabel === '비밀번호 확인')!.props
    .onSubmitEditing;
  act(() => {
    button().props.onPress();
    keyboardSubmit();
  });
  expect(screen.root.findByType(Spinner).props.label).toBe('제출 중이에요');
  expect(button().props.disabled).toBe(true);
  expect(screen.root.findAllByType(Modal)).toHaveLength(nativeModalCount);
  expect(
    screen.root.findAllByProps({ accessibilityElementsHidden: true }).length,
  ).toBeGreaterThan(0);
  expect(alert).not.toHaveBeenCalled();
  act(() => jest.advanceTimersByTime(800));
  expect(screen.root.findAllByType(Spinner)).toHaveLength(0);
  expect(button().props.disabled).toBe(false);
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert).toHaveBeenCalledWith(
    '회원가입 준비 중',
    expect.stringContaining('요청은 전송되지 않아요'),
  );
  expect(router.replace).not.toHaveBeenCalled();
  act(() => keyboardSubmit());
  expect(screen.root.findAllByType(Spinner)).toHaveLength(1);
  act(() => jest.advanceTimersByTime(800));
  expect(alert).toHaveBeenCalledTimes(2);
});

test('회원가입 모의 제출 중 화면을 떠나면 늦은 안내를 표시하지 않는다', () => {
  jest.useFakeTimers();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  fillSignupSubmissionForm();
  press('회원가입');
  act(() => screen.unmount());
  act(() => jest.advanceTimersByTime(800));
  expect(alert).not.toHaveBeenCalled();
});

test.each([
  ['00:00', '00:00'],
  ['09:05', '12:00'],
  ['24:00', '24:00'],
  ['23:59', '23:50'],
  ['24:09', '12:00'],
])('유효하지 않은 시간 범위 %s–%s는 목록에 추가하지 않는다', (start, end) => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mount(<SignupScreen />);
  press('월요일');
  input('시작 시간', start);
  input('종료 시간', end);
  press('추가하기');
  expect(alert).toHaveBeenCalledWith(
    '활동 시간을 확인해 주세요',
    expect.any(String),
  );
  expect(
    screen.root.findAllByProps({
      accessibilityLabel: `${start} ${end} 시간 삭제`,
    }),
  ).toHaveLength(0);
  const fields = screen.root.findAllByType(TextInput);
  expect(
    fields.find((node) => node.props.accessibilityLabel === '시작 시간')!.props
      .value,
  ).toBe(start);
  expect(
    fields.find((node) => node.props.accessibilityLabel === '종료 시간')!.props
      .value,
  ).toBe(end);
});
