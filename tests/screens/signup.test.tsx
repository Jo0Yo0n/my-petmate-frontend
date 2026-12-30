import { expect, jest, test } from '@jest/globals';
import { Redirect, router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { act } from 'react-test-renderer';
import { TextInput } from 'react-native';
import SignupScreen from '@/app/signup';
import LoginScreen from '@/app/login';
import { ToastProvider } from '@/components/Toast';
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
import { tap } from '../components/touch';

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  Redirect: jest.fn(() => null),
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
  useIsFocused: () => true,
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

const count = (label: string) =>
  screen.root.findAllByProps({ accessibilityLabel: label }).length;

const signup = () =>
  mount(
    <ToastProvider>
      <SignupScreen />
    </ToastProvider>,
  );

function fillAccount() {
  input('닉네임', '산책 친구');
  input('이메일', ' MATE@Example.com ');
  input('비밀번호', 'Pass123!');
  input('비밀번호 확인', 'Pass123!');
}

/** 다음을 누르고 동의까지 마친다. */
function leaveAccount() {
  press('다음');
  press('모두 동의할게요');
  press('동의하고 계속하기');
}

/** 첫 단계를 채우고 둘째 단계로 간다. */
function toWalkers() {
  signup();
  fillAccount();
  leaveAccount();
}

const progress = (step: number, total = 4) =>
  expect(count(`${total}단계 중 ${step}단계`)).toBeGreaterThan(0);

test('빈 칸이 있으면 다음 단계로 가지 않는다', () => {
  signup();
  press('다음');
  progress(1);
  expect(text()).toContain('닉네임을 입력해 주세요.');
  expect(text()).toContain('이메일을 입력해 주세요.');
  expect(text()).toContain('비밀번호를 한 번 더 입력해 주세요.');
  input('닉네임', ' 산책');
  expect(text()).not.toContain('닉네임을 입력해 주세요.');
  press('다음');
  progress(1);
  expect(text()).toContain('띄어쓰기는 가운데에 한 칸씩만 돼요.');
});

test('누구와 산책하는지, 개인이면 성별, 지금 찾을지를 골라야 다음으로 간다', () => {
  toWalkers();
  progress(2);
  expect(
    screen.root
      .findAllByProps({ accessibilityRole: 'radio' })
      .every((node) => !node.props.accessibilityState.checked),
  ).toBe(true);
  press('다음');
  progress(2);
  expect(text()).toContain('누구와 산책하는지 골라 주세요.');
  expect(text()).toContain('지금 찾을지 골라 주세요.');
  press('개인');
  press('네, 바로 찾을게요');
  press('다음');
  progress(2);
  expect(text()).toContain('성별을 골라 주세요.');
  press('커플');
  expect(count('여성')).toBe(0);
  press('개인');
  expect(text()).not.toContain('성별을 골라 주세요.');
});

test('바로 찾기를 고르고 다음을 누르면 동네가 오류 없이 나타나고, 고르지 않으면 넘어가지 않는다', async () => {
  const fetchMock = mockSignupFetch(created);
  toWalkers();
  press('가족');
  press('네, 바로 찾을게요');
  press('다음');
  progress(3);
  expect(text()).not.toContain('동네를 한 곳 이상 골라 주세요.');
  press('다음');
  progress(3);
  expect(text()).toContain('동네를 한 곳 이상 골라 주세요.');
  await choose('마포구', '망원동');
  expect(text()).not.toContain('동네를 한 곳 이상 골라 주세요.');
  press('다음');
  progress(4);
  expect(text()).not.toContain('산책 시간을 한 칸 이상 골라 주세요.');
  press('가입하기');
  expect(text()).toContain('산책 시간을 한 칸 이상 골라 주세요.');
  expect(signupCalls(fetchMock)).toHaveLength(0);
});

test('뒤로 갔다 와도 입력이 남는다', async () => {
  mockRegionFetch();
  toWalkers();
  press('가족');
  press('네, 바로 찾을게요');
  press('다음');
  await choose('마포구', '망원동');
  press('뒤로');
  progress(2);
  press('뒤로');
  progress(1);
  expect(
    screen.root.findAllByType(TextInput).map((node) => node.props.value),
  ).toEqual(['산책 친구', ' MATE@Example.com ', 'Pass123!', 'Pass123!']);
  expect(router.back).not.toHaveBeenCalled();
  press('다음');
  press('동의하고 계속하기');
  press('다음');
  expect(count('망원동 빼기')).toBeGreaterThan(0);
});

test('나중에 찾기를 고르면 두 단계로 끝나고 동네와 시간 없이 가입한다', async () => {
  const fetchMock = mockSignupFetch(created);
  toWalkers();
  press('가족');
  press('나중에 찾을게요');
  progress(2, 2);
  expect(count('다음')).toBe(0);
  await submit();
  const body = JSON.parse(String(signupCalls(fetchMock)[0][1]!.body));
  expect(body.discoveryStatus).toBe('paused');
  expect(body).not.toHaveProperty('activityRegionIds');
  expect(body).not.toHaveProperty('availableTimeSlots');
});

test('비밀번호를 쓰는 동안 채운 조건을 알린다', () => {
  signup();
  const rules = () =>
    screen.root
      .findAll(
        (node) =>
          typeof node.type === 'string' &&
          /, (채움|빠짐)$/.test(node.props.accessibilityLabel ?? ''),
      )
      .map((node) => node.props.accessibilityLabel);
  expect(rules()).toEqual([
    '대문자, 빠짐',
    '소문자, 빠짐',
    '숫자, 빠짐',
    '특수문자, 빠짐',
    '8자 이상, 빠짐',
  ]);
  input('비밀번호', 'Pass1');
  expect(rules()).toEqual([
    '대문자, 채움',
    '소문자, 채움',
    '숫자, 채움',
    '특수문자, 빠짐',
    '8자 이상, 빠짐',
  ]);
  input('비밀번호', 'Pass1?');
  expect(text()).toContain('특수문자는 !@#$%^&*만 돼요');
});

test('비밀번호 확인을 입력하는 동안 불일치를 바로 알린다', () => {
  signup();
  const message = '비밀번호가 서로 달라요.';
  input('비밀번호', 'Pass123!');
  input('비밀번호 확인', 'Pass');
  expect(text()).toContain(message);
  input('비밀번호 확인', 'Pass123!');
  expect(text()).not.toContain(message);
  input('비밀번호', 'Pass123!!');
  expect(text()).toContain(message);
});

test('비밀번호 확인 칸의 키보드 완료는 다음과 같다', () => {
  const finish = () =>
    act(() =>
      screen.root
        .findAllByType(TextInput)
        .find((node) => node.props.accessibilityLabel === '비밀번호 확인')!
        .props.onSubmitEditing(),
    );
  signup();
  fillAccount();
  input('비밀번호 확인', 'pass123!');
  finish();
  progress(1);
  input('비밀번호 확인', 'Pass123!');
  finish();
  expect(count('모두 동의할게요')).toBeGreaterThan(0);
});

test('로그인에서 가입으로 이동하고 돌아오며 직접 진입에서도 로그인으로 이동한다', () => {
  mount(<LoginScreen />);
  press('회원가입 →');
  expect(router.push).toHaveBeenCalledWith('/signup');
  act(() => screen.unmount());
  signup();
  press('뒤로');
  expect(router.back).toHaveBeenCalledTimes(1);
  jest.mocked(router.canGoBack).mockReturnValueOnce(false);
  press('뒤로');
  expect(router.replace).toHaveBeenCalledWith('/login');
});

// 지역 목록은 Query가 몇 틱 뒤에 그리므로 버튼이 보일 때까지 기다렸다가 누른다.
async function choose(...labels: string[]) {
  for (const label of labels) {
    await waitFor(() => expect(count(label)).toBeGreaterThan(0));
    press(label);
  }
  await flush();
}

function toRegions() {
  toWalkers();
  press('가족');
  press('네, 바로 찾을게요');
  press('다음');
}

test('지역을 공개 API에서 골라 추가하고 삭제한다', async () => {
  const fetchMock = mockRegionFetch();
  toRegions();
  await choose('마포구', '망원동');
  expect(text()).toContain('망원동');
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    'http://localhost:8080/api/regions',
    'http://localhost:8080/api/regions?parentId=seoul',
    'http://localhost:8080/api/regions?parentId=mapo',
  ]);
  press('망원동 빼기');
  expect(count('망원동 빼기')).toBe(0);
});

test('지역 조회에 실패하면 다시 시도할 수 있다', async () => {
  const fetchMock = mockRegionFetch();
  fetchMock.mockRejectedValueOnce(new Error('offline'));
  toRegions();
  await waitFor(() => expect(text()).toContain('동네를 불러오지 못했어요'));
  await choose('다시 시도');
  await waitFor(() => expect(count('서울특별시')).toBeGreaterThan(0));
});

test('상위 지역을 바꾸면 늦게 온 이전 응답은 버린다', async () => {
  const fetchMock = mockRegionFetch();
  toRegions();
  await waitFor(() => expect(count('마포구')).toBeGreaterThan(0));
  let resolve!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  await choose('마포구', '마포구, 다른 구 보기');
  await act(async () =>
    resolve(
      new Response(
        JSON.stringify({
          items: [{ id: 'late', name: '늦은동', level: 'umd' }],
        }),
      ),
    ),
  );
  await flush();
  expect(text()).not.toContain('늦은동');
  expect(count('마포구')).toBeGreaterThan(0);
});

test('세 곳을 고르면 나머지 동네를 누를 수 없고, 하나를 빼면 다시 고를 수 있다', async () => {
  mockRegionFetch();
  toRegions();
  await choose('마포구', '망원동', '연남동', '합정동');
  expect(text()).toContain('3곳을 모두 골랐어요.');
  tap(screen, '서교동');
  expect(count('서교동 빼기')).toBe(0);
  tap(screen, '망원동 빼기');
  tap(screen, '서교동');
  expect(count('서교동 빼기')).toBeGreaterThan(0);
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

/** 마지막 단계까지 채운다. */
async function fillForm(profile = '가족') {
  toWalkers();
  press(profile);
  if (profile === '개인') press('여성');
  press('네, 바로 찾을게요');
  press('다음');
  await choose('마포구', '망원동');
  press('다음');
  press('요일마다 다르게');
  press('월요일 오전 9시부터 12시');
}

async function submit() {
  press('가입하기');
  await flush();
}

const passwords = () =>
  screen.root
    .findAllByType(TextInput)
    .filter((node) => node.props.accessibilityLabel.startsWith('비밀번호'))
    .map((node) => node.props.value);

/** 첫 단계로 돌아와 비밀번호만 다시 받는다. */
function expectPasswordAgain() {
  progress(1);
  expect(passwords()).toEqual(['', '']);
  expect(text()).toContain('비밀번호를 다시 입력해 주세요.');
  expect(text()).toContain('MATE@Example.com');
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

test('가입 중에 다시 눌러도 요청은 한 번이다', async () => {
  const fetchMock = mockSignupFetch(() => new Promise<Response>(() => {}));
  await fillForm();
  const button = () =>
    screen.root.findAll(
      (node) =>
        typeof node.props.onPress === 'function' &&
        String(node.props.accessibilityLabel).startsWith('가입하'),
    )[0];
  const press1 = button().props.onPress;
  await act(async () => {
    press1();
    press1();
  });
  expect(signupCalls(fetchMock)).toHaveLength(1);
  expect(count('가입하는 중')).toBeGreaterThan(0);
  press('뒤로');
  progress(4);
});

test('가입 중에 화면을 떠나도 성공 응답을 받으면 토큰을 저장해 로그인을 끝낸다', async () => {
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
});

test.each([
  ['EMAIL_ALREADY_EXISTS', '이미 가입된 이메일이에요.'],
  ['NICKNAME_ALREADY_EXISTS', '이미 사용 중인 닉네임이에요.'],
])(
  '409 %s면 첫 단계의 그 칸에 알리고 비밀번호를 다시 받는다',
  async (code, message) => {
    mockSignupFetch(() => problem(409, code));
    await fillForm();
    await submit();
    expect(text()).toContain(message);
    expectPasswordAgain();
  },
);

test('400 fieldErrors는 배열 필드 이름도 그 단계의 입력에 연결한다', async () => {
  mockSignupFetch(() =>
    problem(400, 'VALIDATION_FAILED', [
      { field: 'activityRegionIds[0]', reason: '없는 지역이에요.' },
      { field: 'availableTimeSlots[0].endTime', reason: '시간 오류예요.' },
    ]),
  );
  await fillForm();
  await submit();
  expectPasswordAgain();
  input('비밀번호', 'Pass123!');
  input('비밀번호 확인', 'Pass123!');
  press('다음');
  press('동의하고 계속하기');
  press('다음');
  progress(3);
  expect(text()).toContain('없는 지역이에요.');
  press('다음');
  progress(4);
  expect(text()).toContain('시간 오류예요.');
});

test.each([
  ['응답을 받지 못하면', () => Promise.reject(new Error('offline'))],
  ['201 본문이 이상하면', () => new Response('{}', { status: 201 })],
])('%s 결과가 불명확하다고 알리고 다시 보내지 않는다', async (_, respond) => {
  const fetchMock = mockSignupFetch(respond);
  await fillForm();
  await submit();
  expect(text()).toContain('가입 결과를 확인하지 못했어요');
  expect(signupCalls(fetchMock)).toHaveLength(1);
  press('로그인하기');
  expect(router.back).toHaveBeenCalledTimes(1);
});

test('토큰을 저장하지 못하면 계정 생성을 알리고 로그인으로 보낸다', async () => {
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
  expect(text()).toContain('가입했어요. 로그인해 주세요.');
  expect(jest.mocked(Redirect)).not.toHaveBeenCalled();
  expect(router.back).toHaveBeenCalledTimes(1);
});

test.each([
  ['고칠 입력이 없는 400이면', () => problem(400, 'MALFORMED_REQUEST')],
  ['필드가 빈 400이면', () => problem(400, 'VALIDATION_FAILED', [])],
  ['서버 오류면', () => new Response(null, { status: 503 })],
])('%s 짧게 알리고 비밀번호를 다시 받는다', async (_, respond) => {
  mockSignupFetch(respond);
  await fillForm();
  await submit();
  expect(text()).toContain('가입하지 못했어요. 다시 눌러 주세요.');
  expectPasswordAgain();
});
