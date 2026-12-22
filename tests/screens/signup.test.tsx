import { expect, jest, test } from '@jest/globals';
import { Redirect, router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { act } from 'react-test-renderer';
import { Alert, Modal, TextInput } from 'react-native';
import SignupScreen from '@/app/signup';
import LoginScreen from '@/app/login';
import { Spinner } from '@/components/Spinner';
import {
  flush,
  input,
  loginResponse,
  mockRegionFetch,
  mount,
  press,
  screen,
  text,
  waitFor,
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

test('비밀번호 확인을 입력하는 동안 불일치를 바로 알린다', () => {
  mount(<SignupScreen />);
  const message = '비밀번호가 일치하지 않아요.';
  input('비밀번호', 'Pass123!');
  input('비밀번호 확인', 'Pass');
  expect(text()).toContain(message);
  input('비밀번호 확인', 'Pass123!');
  expect(text()).not.toContain(message);
  input('비밀번호', 'Pass123!!');
  expect(text()).toContain(message);
});

test('쉬는 중을 고르면 지역·시간 입력을 숨긴다', () => {
  mount(<SignupScreen />);
  expect(count('산책 지역 선택')).toBeGreaterThan(0);
  press('쉬는 중');
  expect(count('산책 지역 선택')).toBe(0);
  expect(count('월요일')).toBe(0);
  press('회원가입');
  expect(text()).not.toContain('활동 지역을 1곳 이상 선택해 주세요.');
  press('찾는 중');
  expect(count('산책 지역 선택')).toBeGreaterThan(0);
});

test('비밀번호 원문이 다르면 키보드 제출도 요청하지 않는다', async () => {
  const fetchMock = mockSignupFetch(() => created());
  await fillForm();
  input('비밀번호 확인', 'pass123!');
  await act(async () =>
    screen.root
      .findAllByType(TextInput)
      .find((node) => node.props.accessibilityLabel === '비밀번호 확인')!
      .props.onSubmitEditing(),
  );
  expect(text()).toContain('비밀번호가 일치하지 않아요.');
  expect(signupCalls(fetchMock)).toHaveLength(0);
});

test('로그인에서 가입으로 이동하고 돌아오며 직접 진입에서도 로그인으로 이동한다', () => {
  mount(<LoginScreen />);
  press('회원가입 →');
  expect(router.push).toHaveBeenCalledWith('/signup');
  act(() => screen.unmount());
  mount(<SignupScreen />);
  press('로그인');
  expect(router.back).toHaveBeenCalledTimes(1);
  jest.mocked(router.canGoBack).mockReturnValueOnce(false);
  press('← 로그인으로');
  expect(router.replace).toHaveBeenCalledWith('/login');
});

const count = (label: string) =>
  screen.root.findAllByProps({ accessibilityLabel: label }).length;

// 지역 목록은 Query가 몇 틱 뒤에 그리므로 버튼이 보일 때까지 기다렸다가 누른다.
async function choose(...labels: string[]) {
  for (const label of labels) {
    await waitFor(() => expect(count(label)).toBeGreaterThan(0));
    press(label);
  }
  await flush();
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
  await waitFor(() => expect(text()).toContain('지역을 불러오지 못했어요.'));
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

const created = () =>
  new Response(JSON.stringify(loginResponse), { status: 201 });

function problem(status: number, code: string, fieldErrors?: object[]) {
  const requestId = 'req-01ARZ3NDEKTSV4RRFFQ69G5FAV';
  return new Response(
    JSON.stringify({
      type: 'urn:my-petmate:problem:fixture',
      title: 'fixture',
      detail: 'fixture',
      instance: '/api/auth/signup',
      status,
      code,
      requestId,
      fieldErrors,
    }),
    {
      status,
      headers: {
        'Content-Type': 'application/problem+json',
        'My-Petmate-Request-Id': requestId,
      },
    },
  );
}

/** 지역 조회는 그대로 두고 가입 요청의 응답만 바꾼다. */
function mockSignupFetch(respond: () => Response | Promise<Response>) {
  const spy = mockRegionFetch();
  const regions = spy.getMockImplementation()!;
  spy.mockImplementation(async (url, init) =>
    String(url).endsWith('/api/auth/signup') ? respond() : regions(url, init),
  );
  return spy;
}

const signupCalls = (spy: ReturnType<typeof mockRegionFetch>) =>
  spy.mock.calls.filter(([url]) => String(url).endsWith('/api/auth/signup'));

async function fillForm(profile = '가족', status = '찾는 중') {
  mount(<SignupScreen />);
  input('닉네임', '산책 친구');
  input('이메일', ' MATE@Example.com ');
  input('비밀번호', 'Pass123!');
  input('비밀번호 확인', 'Pass123!');
  press(profile);
  if (profile === '개인') press('여성');
  press(status);
  if (status === '쉬는 중') return;
  await choose('산책 지역 선택', '서울특별시', '마포구', '망원동');
  press('지역 선택 완료');
  press('월요일');
  press('추가하기');
}

async function submit() {
  press('회원가입');
  await flush();
}

const passwords = () =>
  screen.root
    .findAllByType(TextInput)
    .filter((node) => node.props.accessibilityLabel.startsWith('비밀번호'))
    .map((node) => node.props.value);

function pressAlertButton(alert: { mock: { calls: unknown[][] } }) {
  const buttons = alert.mock.calls[0][2] as { onPress: () => void }[];
  act(() => buttons[0].onPress());
}

test.each([
  ['개인', 'individual', 'female'],
  ['커플', 'couple', undefined],
  ['가족', 'family', undefined],
])('%s로 가입하면 계약대로 요청한다', async (label, profileType, gender) => {
  const fetchMock = mockSignupFetch(created);
  await fillForm(label);
  await submit();
  const [, init] = signupCalls(fetchMock)[0];
  expect(JSON.parse(String(init!.body))).toEqual({
    nickname: '산책 친구',
    email: 'mate@example.com',
    password: 'Pass123!',
    profileType,
    ...(gender && { gender }),
    discoveryStatus: 'searching',
    activityRegionIds: ['망원동'],
    availableTimeSlots: [
      { dayOfWeek: 'mon', startTime: '09:00', endTime: '12:00' },
    ],
  });
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
    expect.any(String),
    'fixture-refresh',
    expect.anything(),
  );
  expect(jest.mocked(Redirect).mock.calls.at(-1)![0]).toEqual({
    href: '/profile',
  });
});

test('지역·시간을 고른 뒤 쉬는 중으로 바꾸면 보내지 않는다', async () => {
  const fetchMock = mockSignupFetch(created);
  await fillForm();
  press('쉬는 중');
  await submit();
  const [, init] = signupCalls(fetchMock)[0];
  const body = JSON.parse(String(init!.body));
  expect(body.discoveryStatus).toBe('paused');
  expect(body).not.toHaveProperty('activityRegionIds');
  expect(body).not.toHaveProperty('availableTimeSlots');
});

test('지역과 시간이 없거나 입력 규칙에 어긋나면 요청하지 않는다', async () => {
  const fetchMock = mockSignupFetch(created);
  mount(<SignupScreen />);
  input('닉네임', ' 산책');
  input('비밀번호', 'password');
  press('회원가입');
  expect(text()).toContain('공백은 가운데에 한 칸씩만 돼요.');
  expect(text()).toContain('비밀번호 조건을 확인해 주세요.');
  expect(text()).toContain('활동 지역을 1곳 이상 선택해 주세요.');
  expect(text()).toContain('활동 가능한 시간을 1개 이상 추가해 주세요.');
  expect(fetchMock).not.toHaveBeenCalled();
});

test('가입 중에 다시 눌러도 요청은 한 번이다', async () => {
  const fetchMock = mockSignupFetch(() => new Promise<Response>(() => {}));
  await fillForm();
  const button = () =>
    screen.root.findAllByProps({ accessibilityLabel: '회원가입' })[0];
  const press1 = button().props.onPress;
  await act(async () => {
    press1();
    press1();
  });
  expect(signupCalls(fetchMock)).toHaveLength(1);
  expect(button().props.disabled).toBe(true);
  expect(screen.root.findByType(Spinner).props.label).toBe('제출 중이에요');
});

test('가입 중에 화면을 떠나도 성공 응답을 받으면 토큰을 저장해 로그인을 끝낸다', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let resolve!: (response: Response) => void;
  mockSignupFetch(
    () =>
      new Promise<Response>((done) => {
        resolve = done;
      }),
  );
  await fillForm();
  await submit();
  act(() => screen.unmount());
  resolve(created());
  await flush();
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
    expect.any(String),
    loginResponse.refreshToken,
    expect.anything(),
  );
  expect(alert).not.toHaveBeenCalled();
});

test.each([
  ['EMAIL_ALREADY_EXISTS', '이미 가입된 이메일이에요.'],
  ['NICKNAME_ALREADY_EXISTS', '이미 사용 중인 닉네임이에요.'],
])('409 %s면 해당 입력에 알리고 비밀번호를 지운다', async (code, message) => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockSignupFetch(() => problem(409, code));
  await fillForm();
  await submit();
  expect(text()).toContain(message);
  expect(alert).toHaveBeenCalledWith('회원가입 실패', message);
  expect(passwords()).toEqual(['', '']);
});

test('400 fieldErrors는 배열 필드 이름도 해당 입력에 연결한다', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockSignupFetch(() =>
    problem(400, 'VALIDATION_FAILED', [
      { field: 'activityRegionIds[0]', reason: '없는 지역이에요.' },
      { field: 'availableTimeSlots[0].endTime', reason: '시간 오류예요.' },
    ]),
  );
  await fillForm();
  await submit();
  expect(text()).toContain('없는 지역이에요.');
  expect(text()).toContain('시간 오류예요.');
});

test.each([
  ['응답을 받지 못하면', () => Promise.reject(new Error('offline'))],
  ['201 본문이 이상하면', () => new Response('{}', { status: 201 })],
])('%s 결과가 불명확하다고 알리고 다시 보내지 않는다', async (_, respond) => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const fetchMock = mockSignupFetch(respond);
  await fillForm();
  await submit();
  expect(alert).toHaveBeenCalledWith(
    '가입 결과를 확인하지 못했어요',
    expect.stringContaining('로그인해서 확인'),
    expect.anything(),
  );
  expect(signupCalls(fetchMock)).toHaveLength(1);
  pressAlertButton(alert);
  expect(router.back).toHaveBeenCalledTimes(1);
});

test('토큰을 저장하지 못하면 계정 생성을 알리고 로그인으로 보낸다', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest
    .mocked(SecureStore.setItemAsync)
    .mockRejectedValueOnce(new Error('keychain'));
  const fetchMock = mockSignupFetch(created);
  await fillForm();
  await submit();
  expect(fetchMock).toHaveBeenCalledWith(
    'http://localhost:8080/api/auth/logout',
    expect.objectContaining({
      method: 'POST',
      body: '{"refreshToken":"fixture-refresh"}',
    }),
  );
  expect(alert).toHaveBeenCalledWith(
    '가입 완료',
    '계정은 만들어졌어요. 로그인해 주세요.',
    expect.anything(),
  );
  expect(jest.mocked(Redirect)).not.toHaveBeenCalled();
  pressAlertButton(alert);
  expect(router.back).toHaveBeenCalledTimes(1);
});

test.each([
  ['MALFORMED_REQUEST', undefined],
  ['VALIDATION_FAILED', []],
])(
  '400 %s에 고칠 입력이 없으면 다시 시도를 권하지 않는다',
  async (code, fieldErrors) => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockSignupFetch(() => problem(400, code, fieldErrors));
    await fillForm();
    await submit();
    expect(alert).toHaveBeenCalledWith(
      '회원가입 실패',
      '앱 문제로 가입할 수 없어요.',
    );
  },
);

test('서버 오류면 잠시 후 재시도를 안내한다', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockSignupFetch(() => new Response(null, { status: 503 }));
  await fillForm();
  await submit();
  expect(alert).toHaveBeenCalledWith(
    '회원가입 실패',
    '가입하지 못했어요. 잠시 후 다시 시도해 주세요.',
  );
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
