import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as SecureStore from 'expo-secure-store';
import { StrictMode, type ReactElement } from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import LoginScreen from '@/app/login';
import { RestoreGate } from '@/features/auth/components/RestoreGate';
import { useGuardianQuery } from '@/features/guardian/useGuardianQuery';
import { TestSessionProvider } from '../TestProviders';
import { SpinnerProvider } from '@/components/Spinner';
import { ToastProvider } from '@/components/Toast';

jest.mock('expo-router', () => ({
  useIsFocused: () => true,
  router: { push: jest.fn() },
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'when-unlocked-this-device-only',
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const guardian = {
  id: '80f224bb-aea8-42e5-b11a-5b01f13189d2',
  email: 'mate@example.com',
  profileType: 'individual',
  gender: 'female',
  status: 'active',
  nickname: '보리네',
  discoveryStatus: 'searching',
  photoUrl: null,
  activityRegions: [],
  availableTimeSlots: [],
};
const tokens = {
  accessToken: 'fixture-access-1',
  refreshToken: 'fixture-refresh-1',
};

const ok = (body: unknown) => async () => new Response(JSON.stringify(body));
const offline = async (): Promise<Response> => {
  throw new Error('offline');
};
function problem(status: number, code: string) {
  const requestId = 'req-01ARZ3NDEKTSV4RRFFQ69G5FAV';
  return async () =>
    new Response(
      JSON.stringify({
        type: 'urn:my-petmate:problem:fixture',
        title: 'fixture',
        detail: 'fixture',
        instance: '/api/fixture',
        status,
        code,
        requestId,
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

// 넘긴 응답을 순서대로 한 번씩 돌려주고, 그 뒤 요청은 통신 실패가 된다.
function mockFetch(...responses: (() => Promise<Response>)[]) {
  const spy = jest.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    throw new Error('unexpected request');
  });
  responses.forEach((respond) => spy.mockImplementationOnce(respond));
  return spy;
}
const requests = (spy: ReturnType<typeof mockFetch>) =>
  spy.mock.calls.map(([url]) => String(url).replace('http://localhost', ''));

// 게이트 뒤에 오는 화면 대신 쓰는 자식. 라우터 없이 무엇이 보이는지만 확인한다.
function ChildProbe() {
  const { data: current } = useGuardianQuery();
  return <Text>{current ? `자식 화면 ${current.nickname}` : '자식 화면'}</Text>;
}

let screen: ReactTestRenderer;
function tree(child: ReactElement, strict: boolean) {
  const app = (
    <TestSessionProvider>
      <SpinnerProvider>
        <ToastProvider>
          <RestoreGate>{child}</RestoreGate>
        </ToastProvider>
      </SpinnerProvider>
    </TestSessionProvider>
  );
  return strict ? <StrictMode>{app}</StrictMode> : app;
}
async function startApp(
  child: ReactElement = <ChildProbe />,
  { strict = false } = {},
) {
  await act(async () => {
    screen = create(tree(child, strict));
  });
}
const text = () => JSON.stringify(screen.toJSON());
function button(label: string) {
  const found = screen.root.findAll(
    (node) =>
      typeof node.props.onPress === 'function' &&
      node.props.accessibilityLabel === label,
  )[0];
  if (!found) throw new Error(`Button missing: ${label}`);
  return found.props.onPress as () => void;
}
async function press(label: string) {
  const onPress = button(label);
  await act(async () => onPress());
}
const restoreSpinner = () =>
  screen.root.findAll(
    (node) =>
      typeof node.type === 'string' &&
      node.props.accessibilityRole === 'progressbar' &&
      node.props.accessibilityLabel === '로그인 상태를 확인하는 중이에요',
  );

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost';
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue('fixture-stored');
  jest.mocked(SecureStore.setItemAsync).mockResolvedValue();
  jest.mocked(SecureStore.deleteItemAsync).mockResolvedValue();
  jest
    .spyOn(AccessibilityInfo, 'announceForAccessibility')
    .mockImplementation(() => {});
});
const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
afterEach(() => {
  act(() => screen?.unmount());
  jest.resetAllMocks();
  jest.restoreAllMocks();
  if (baseUrl === undefined) delete process.env.EXPO_PUBLIC_API_BASE_URL;
  else process.env.EXPO_PUBLIC_API_BASE_URL = baseUrl;
});

test('복원 중에는 복원 스피너만 보이고 자식 화면은 보이지 않는다', async () => {
  jest.mocked(SecureStore.getItemAsync).mockReturnValue(new Promise(() => {}));
  mockFetch();
  await startApp();

  expect(restoreSpinner()).toHaveLength(1);
  expect(text()).not.toContain('자식 화면');
});

test('복원이 끝나면 스피너가 사라지고 자식 화면이 보인다', async () => {
  mockFetch(ok(tokens), ok(guardian));
  await startApp();

  expect(restoreSpinner()).toHaveLength(0);
  expect(text()).toContain('자식 화면 보리네');
});

test.each([
  [
    '저장 값 읽기 실패',
    () =>
      jest
        .mocked(SecureStore.getItemAsync)
        .mockRejectedValue(new Error('keychain unavailable')),
    [] as (() => Promise<Response>)[],
    '기기에 저장된 로그인 정보를 확인하지 못했어요.',
  ],
  ['refresh 통신 실패', () => {}, [offline], '서버와 통신하지 못했어요.'],
  [
    '새 토큰 저장 실패',
    () =>
      jest
        .mocked(SecureStore.setItemAsync)
        .mockRejectedValue(new Error('keychain unavailable')),
    [ok(tokens)],
    '기기에 저장된 로그인 정보를 확인하지 못했어요.',
  ],
  [
    '내 정보 조회 실패',
    () => {},
    [ok(tokens), offline],
    '내 정보를 불러오지 못했어요.',
  ],
])(
  '%s이면 원인 문구와 함께 재시도 화면이 뜬다',
  async (_, arrange, responses, message) => {
    arrange();
    mockFetch(...responses);
    await startApp();

    expect(text()).toContain(message);
    expect(text()).not.toContain('자식 화면');
    expect(
      screen.root.findAll((node) => node.props.accessibilityRole === 'alert'),
    ).not.toHaveLength(0);
    button('다시 시도');
    button('로그인 화면으로');
  },
);

test('내 정보 조회 실패 후 다시 시도하면 refresh 없이 내 정보부터 다시 요청해 복원한다', async () => {
  const fetchMock = mockFetch(ok(tokens), offline, ok(guardian));
  await startApp();
  expect(text()).not.toContain('보리네');

  await press('다시 시도');

  expect(requests(fetchMock)).toEqual([
    '/api/auth/refresh',
    '/api/guardians/me',
    '/api/guardians/me',
  ]);
  expect(SecureStore.getItemAsync).toHaveBeenCalledTimes(1);
  expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
  expect(text()).toContain('자식 화면 보리네');
});

test('저장 값 읽기 실패 후 다시 시도하면 저장 값을 다시 읽어 복원한다', async () => {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockRejectedValueOnce(new Error('keychain unavailable'));
  const fetchMock = mockFetch(ok(tokens), ok(guardian));
  await startApp();
  expect(text()).toContain('기기에 저장된 로그인 정보를 확인하지 못했어요.');
  expect(fetchMock).not.toHaveBeenCalled();

  await press('다시 시도');

  expect(SecureStore.getItemAsync).toHaveBeenCalledTimes(2);
  expect(requests(fetchMock)).toEqual([
    '/api/auth/refresh',
    '/api/guardians/me',
  ]);
  expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
  expect(jest.mocked(SecureStore.setItemAsync).mock.calls[0][1]).toBe(
    tokens.refreshToken,
  );
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  expect(text()).toContain('자식 화면 보리네');
});

test('refresh 통신 실패 후 다시 시도하면 저장 값을 지우지 않고 refresh부터 다시 해 복원한다', async () => {
  const fetchMock = mockFetch(offline, ok(tokens), ok(guardian));
  await startApp();
  expect(text()).toContain('서버와 통신하지 못했어요.');
  expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();

  await press('다시 시도');

  expect(requests(fetchMock)).toEqual([
    '/api/auth/refresh',
    '/api/auth/refresh',
    '/api/guardians/me',
  ]);
  expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  expect(text()).toContain('자식 화면 보리네');
});

test('다시 시도를 연타해도 요청은 한 번만 나간다', async () => {
  let answer!: (response: Response) => void;
  const fetchMock = mockFetch(
    ok(tokens),
    offline,
    () =>
      new Promise<Response>((done) => {
        answer = done;
      }),
  );
  await startApp();

  const retry = button('다시 시도');
  await act(async () => {
    retry();
    retry();
    retry();
  });
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(restoreSpinner()).toHaveLength(1);

  await act(async () => answer(new Response(JSON.stringify(guardian))));
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(text()).toContain('자식 화면 보리네');
});

test('로그인 화면으로를 누르면 자식 화면으로 넘어가고 저장 값은 지우지 않는다', async () => {
  const fetchMock = mockFetch(offline);
  await startApp();

  await press('로그인 화면으로');

  expect(text()).toContain('자식 화면');
  expect(text()).not.toContain('보리네');
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

// 로그인 화면이 띄운 짧은 알림. 띄울 때마다 한 번씩 읽어 준다.
const announced = () =>
  jest
    .mocked(AccessibilityInfo.announceForAccessibility)
    .mock.calls.map(([message]) => message);

test.each([false, true])(
  '저장된 로그인이 거부되면 로그인 화면에서 한 번만 짧게 알린다 (StrictMode %s)',
  async (strict) => {
    mockFetch(problem(401, 'AUTH_REFRESH_INVALID'));
    await startApp(<LoginScreen />, { strict });
    expect(announced()).toEqual(['다시 로그인해 주세요']);

    // 로그인 화면을 다시 열어도 같은 안내가 다시 뜨지 않는다.
    await act(async () =>
      screen.update(tree(<LoginScreen key="again" />, strict)),
    );
    expect(announced()).toHaveLength(1);
  },
);

test.each([
  ['refresh', 'ACCOUNT_RESTRICTED', '이용이 정지된 계정이라'],
  ['내 정보', 'ACCOUNT_WITHDRAWN', '탈퇴한 계정이라'],
])(
  '%s가 %s이면 로그인 화면에 이유를 쓰고 짧은 알림은 띄우지 않는다',
  async (step, code, message) => {
    mockFetch(
      ...(step === 'refresh'
        ? [problem(403, code)]
        : [ok(tokens), problem(403, code)]),
    );
    await startApp(<LoginScreen />);

    expect(text()).toContain(message);
    expect(announced()).toEqual([]);
  },
);

test('정상 복원으로 끝나면 로그인 화면에 안내를 띄우지 않는다', async () => {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
  mockFetch();
  await startApp(<LoginScreen />);

  expect(announced()).toEqual([]);
});
