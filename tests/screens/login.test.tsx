import { expect, jest, test } from '@jest/globals';
import { act } from 'react-test-renderer';
import * as SecureStore from 'expo-secure-store';
import { TextInput } from 'react-native';
import LoginScreen from '@/app/login';
import ProfileScreen from '@/app/(tabs)/profile';
import {
  createTestQueryClient,
  isSignedIn,
  TestSessionProvider,
} from '../TestProviders';
import {
  input,
  isBusy,
  loginForm,
  loginResponse,
  mockLoginFetch,
  mount,
  press,
  screen,
  text,
  waitFor,
} from './helpers';

jest.mock('expo-router', () => ({
  useIsFocused: () => true,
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

test('잘못된 로그인 입력은 요청하지 않고 이메일만 정규화한다', async () => {
  const fetchMock = mockLoginFetch();
  mount(<LoginScreen />);
  input('이메일', 'invalid');
  input('비밀번호', 'x'.repeat(73));
  expect(text()).not.toContain('이메일 주소를 확인해 주세요.');

  press('로그인');
  expect(text()).toContain('이메일 주소를 확인해 주세요.');
  expect(text()).toContain('비밀번호는 72자 이하로 입력해 주세요.');
  expect(fetchMock).not.toHaveBeenCalled();
  expect(isBusy('로그인하는 중')).toBe(false);

  input('이메일', 'mate@.');
  expect(text()).toContain('이메일 주소를 확인해 주세요.');

  input('이메일', ' MATE@EXAMPLE.COM ');
  input('비밀번호', ' ');
  expect(text()).not.toContain('이메일 주소를 확인해 주세요.');
  expect(text()).not.toContain('비밀번호는 72자 이하로 입력해 주세요.');
  await act(async () => {
    screen.root
      .findAllByProps({ accessibilityLabel: '로그인' })[0]
      .props.onPress();
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith(
    'http://localhost:8080/api/auth/login',
    expect.objectContaining({
      method: 'POST',
      body: '{"email":"mate@example.com","password":" "}',
    }),
  );
});

// 화면을 떠나도 로그인 요청과 토큰 저장은 끝까지 간다. 성공하면 보호 화면에서 로그인 상태가 보인다.
test('로그인 화면을 떠나도 성공 응답을 받으면 로그인을 끝낸다', async () => {
  const fetchMock = mockLoginFetch();
  let resolve!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  loginForm();
  await act(async () => press('로그인'));
  mountProfile();
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse.guardian)),
  );

  await act(async () => resolve(new Response(JSON.stringify(loginResponse))));

  await waitFor(() => expect(text()).toContain('보리네'));
  expect(isSignedIn()).toBe(true);
});

test.each<[string, () => Promise<Response>, string]>([
  [
    '오프라인',
    () => Promise.reject(new Error('offline')),
    '로그인하지 못했어요.',
  ],
  [
    '잘못된 성공 응답',
    () => Promise.resolve(new Response('{"guardian":{}}')),
    '로그인하지 못했어요.',
  ],
  [
    '자격 증명 오류',
    () => {
      const requestId = 'req-01ARZ3NDEKTSV4RRFFQ69G5FAV';
      return Promise.resolve(
        new Response(
          JSON.stringify({
            type: 'urn:my-petmate:problem:invalid-credentials',
            title: '유효하지 않은 로그인 정보',
            detail: '이메일 또는 비밀번호가 올바르지 않습니다.',
            instance: '/api/auth/login',
            status: 401,
            code: 'AUTH_INVALID_CREDENTIALS',
            requestId,
          }),
          {
            status: 401,
            headers: {
              'Content-Type': 'application/problem+json',
              'My-Petmate-Request-Id': requestId,
            },
          },
        ),
      );
    },
    '이메일이나 비밀번호가 맞지 않아요.',
  ],
])(
  '%s에서 세션을 만들지 않고 다시 입력할 수 있다',
  async (_, respond, message) => {
    const fetchMock = mockLoginFetch().mockImplementationOnce(respond);
    loginForm();
    await act(async () => {
      await screen.root
        .findAllByProps({ accessibilityLabel: '로그인' })[0]
        .props.onPress();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(text()).toContain(message);
    // 이메일은 남기고 비밀번호는 지운다.
    expect(fieldValue('이메일')).toBe('mate@example.com');
    expect(isSignedIn()).toBe(false);
    expect(isBusy('로그인하는 중')).toBe(false);
    expect(fieldValue('비밀번호')).toBe('');
  },
);

const fieldValue = (label: string) =>
  screen.root
    .findAllByType(TextInput)
    .find((node) => node.props.accessibilityLabel === label)!.props.value;

function problem(status: number, code: string) {
  const requestId = 'req-01ARZ3NDEKTSV4RRFFQ69G5FAV';
  return new Response(
    JSON.stringify({
      type: 'urn:my-petmate:problem:fixture',
      title: 'fixture',
      detail: 'fixture',
      instance: '/api/auth/login',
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

test.each([
  ['ACCOUNT_RESTRICTED', '이용이 정지된 계정이라 로그인할 수 없어요.'],
  ['ACCOUNT_WITHDRAWN', '탈퇴한 계정이라 로그인할 수 없어요.'],
])(
  '%s 계정은 제목 아래에 이유를 쓰고, 다시 로그인을 누르면 지운다',
  async (code, message) => {
    const fetchMock = mockLoginFetch().mockResolvedValueOnce(
      problem(403, code),
    );
    loginForm();
    await act(async () => press('로그인'));
    expect(text()).toContain('오늘도 같이 걸을까요?');
    expect(text()).toContain(message);

    fetchMock.mockReturnValueOnce(new Promise<Response>(() => {}));
    jest.useFakeTimers();
    input('비밀번호', 'Pass123!');
    await act(async () => press('로그인'));
    expect(text()).not.toContain(message);
  },
);

test('로그인 필수 입력 오류에서는 제출을 시작하지 않는다', () => {
  mount(<LoginScreen />);
  press('로그인');
  expect(text()).toContain('이메일을 입력해 주세요.');
  expect(text()).toContain('비밀번호를 입력해 주세요.');
  expect(isBusy('로그인하는 중')).toBe(false);
});

function mountProfile() {
  act(() => {
    screen.update(
      <TestSessionProvider>
        <ProfileScreen />
      </TestSessionProvider>,
    );
  });
}

function deferredSave() {
  let finish!: () => void;
  jest.mocked(SecureStore.setItemAsync).mockReturnValueOnce(
    new Promise<void>((done) => {
      finish = done;
    }),
  );
  return { finish: () => finish() };
}

test('로그인 성공 시 refresh token만 저장하고 저장이 끝난 뒤 보호 화면으로 이동한다', async () => {
  mockLoginFetch().mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse)),
  );
  const save = deferredSave();
  loginForm();
  await act(async () => press('로그인'));

  expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
  const [key, value, options] = jest.mocked(SecureStore.setItemAsync).mock
    .calls[0];
  expect(typeof key).toBe('string');
  expect(value === loginResponse.refreshToken).toBe(true);
  expect(options).toEqual({
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  expect(isSignedIn()).toBe(false);
  expect(isBusy('로그인하는 중')).toBe(true);

  await act(async () => save.finish());
  expect(isSignedIn()).toBe(true);
  expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
});

test('refresh token 저장에 실패하면 보호 화면에 진입하지 않고 재로그인을 안내한다', async () => {
  const fetchMock = mockLoginFetch().mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse)),
  );
  jest
    .mocked(SecureStore.setItemAsync)
    .mockRejectedValueOnce(new Error('keychain unavailable'));
  loginForm();
  await act(async () => press('로그인'));

  // 저장하지 못한 토큰은 서버 폐기를 요청한다.
  expect(fetchMock).toHaveBeenLastCalledWith(
    'http://localhost:8080/api/auth/logout',
    expect.objectContaining({ body: '{"refreshToken":"fixture-refresh"}' }),
  );
  expect(text()).toContain('다시 로그인해 주세요.');
  expect(text()).not.toMatch(
    /fixture-(access|refresh)|Pass123!|keychain unavailable/,
  );
  expect(isSignedIn()).toBe(false);
  expect(isBusy('로그인하는 중')).toBe(false);

  mountProfile();
  expect(isSignedIn()).toBe(false);
});

test('refresh token 저장 중 로그인 화면을 떠나도 저장이 끝나면 로그인을 끝내고 토큰을 지우지 않는다', async () => {
  const fetchMock = mockLoginFetch().mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse)),
  );
  const save = deferredSave();
  loginForm();
  await act(async () => press('로그인'));
  expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);

  mountProfile();
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse.guardian)),
  );
  await act(async () => save.finish());

  await waitFor(() => expect(text()).toContain('보리네'));
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  expect(isSignedIn()).toBe(true);
});

// 비밀번호는 요청 처리 중에만 메모리에 둔다. mutation 상태에도 남기지 않는다.
test('로그인 요청이 끝나면 비밀번호가 담긴 요청 값을 Query에 남기지 않는다', async () => {
  mockLoginFetch().mockResolvedValueOnce(new Response(null, { status: 503 }));
  const client = createTestQueryClient();
  loginForm(client);

  await act(async () => press('로그인'));

  await waitFor(() => expect(text()).toContain('로그인하지 못했어요.'));
  await waitFor(() =>
    expect(client.getMutationCache().getAll()).toHaveLength(0),
  );
});
