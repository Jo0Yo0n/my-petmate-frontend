import { expect, jest, test } from '@jest/globals';
import { Redirect } from 'expo-router';
import { act } from 'react-test-renderer';
import * as SecureStore from 'expo-secure-store';
import { Alert, TextInput } from 'react-native';
import LoginScreen from '../../src/app/login';
import ProfileScreen from '../../src/app/profile';
import { SessionProvider } from '../../src/auth/SessionProvider';
import { Spinner, SpinnerProvider } from '../../src/components/Spinner';
import {
  input,
  loginForm,
  loginResponse,
  mockLoginFetch,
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

test('잘못된 로그인 입력은 요청하지 않고 이메일만 정규화한다', async () => {
  const fetchMock = mockLoginFetch();
  mount(<LoginScreen />);
  input('이메일', 'invalid');
  input('비밀번호', 'x'.repeat(73));
  expect(text()).not.toContain('이메일 주소 형식을 확인해 주세요.');

  press('로그인');
  expect(text()).toContain('이메일 주소 형식을 확인해 주세요.');
  expect(text()).toContain('비밀번호는 72자 이하로 입력해 주세요.');
  expect(fetchMock).not.toHaveBeenCalled();
  expect(screen.root.findAllByType(Spinner)).toHaveLength(0);

  input('이메일', 'mate@.');
  expect(text()).toContain('이메일 주소 형식을 확인해 주세요.');

  input('이메일', ' MATE@EXAMPLE.COM ');
  input('비밀번호', ' ');
  expect(text()).not.toContain('이메일 주소 형식을 확인해 주세요.');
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

test('로그인 화면을 떠난 뒤 받은 성공 응답으로 세션을 만들지 않는다', async () => {
  const fetchMock = mockLoginFetch();
  let resolve!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  loginForm();
  press('로그인');
  act(() => {
    screen.update(
      <SessionProvider>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </SessionProvider>,
    );
  });
  expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
  await act(async () => resolve(new Response(JSON.stringify(loginResponse))));
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
});

test.each<[string, () => Promise<Response>, string]>([
  [
    '오프라인',
    () => Promise.reject(new Error('offline')),
    '서버에 연결하지 못했어요.',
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
    '이메일 또는 비밀번호를 확인해 주세요.',
  ],
])(
  '%s에서 세션을 만들지 않고 다시 입력할 수 있다',
  async (_, respond, message) => {
    const fetchMock = mockLoginFetch().mockImplementationOnce(respond);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    loginForm();
    await act(async () => {
      await screen.root
        .findAllByProps({ accessibilityLabel: '로그인' })[0]
        .props.onPress();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith(
      '로그인 실패',
      expect.stringContaining(message),
    );
    expect(screen.root.findAllByType(Redirect)).toHaveLength(0);
    expect(screen.root.findAllByType(Spinner)).toHaveLength(0);
    expect(
      screen.root
        .findAllByType(TextInput)
        .find((node) => node.props.accessibilityLabel === '비밀번호')!.props
        .value,
    ).toBe('');
  },
);

test('로그인 필수 입력 오류에서는 제출을 시작하지 않는다', () => {
  mount(<LoginScreen />);
  press('로그인');
  expect(text()).toContain('이메일을 입력해 주세요.');
  expect(text()).toContain('비밀번호를 입력해 주세요.');
  expect(screen.root.findAllByType(Spinner)).toHaveLength(0);
});

function mountProfile() {
  act(() => {
    screen.update(
      <SessionProvider>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </SessionProvider>,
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
  expect(screen.root.findAllByType(Redirect)).toHaveLength(0);
  expect(screen.root.findByType(Spinner).props.label).toBe('로그인 중이에요');

  await act(async () => save.finish());
  expect(screen.root.findByType(Redirect).props.href).toBe('/profile');
  expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
});

test('refresh token 저장에 실패하면 보호 화면에 진입하지 않고 재로그인을 안내한다', async () => {
  const fetchMock = mockLoginFetch().mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse)),
  );
  jest
    .mocked(SecureStore.setItemAsync)
    .mockRejectedValueOnce(new Error('keychain unavailable'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  loginForm();
  await act(async () => press('로그인'));

  // 저장하지 못한 토큰은 서버 폐기를 요청한다.
  expect(fetchMock).toHaveBeenLastCalledWith(
    'http://localhost:8080/api/auth/logout',
    expect.objectContaining({ body: '{"refreshToken":"fixture-refresh"}' }),
  );
  expect(alert).toHaveBeenCalledTimes(1);
  const [title, message] = alert.mock.calls[0];
  expect(title).toBe('로그인 실패');
  expect(message).toContain('다시 로그인해 주세요.');
  expect(JSON.stringify(alert.mock.calls)).not.toMatch(
    /fixture-(access|refresh)|Pass123!|keychain unavailable/,
  );
  expect(screen.root.findAllByType(Redirect)).toHaveLength(0);
  expect(screen.root.findAllByType(Spinner)).toHaveLength(0);

  mountProfile();
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
});

test('refresh token 저장 중 로그인 화면을 떠나면 저장이 끝난 뒤 삭제하고 세션을 반영하지 않는다', async () => {
  mockLoginFetch().mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse)),
  );
  const save = deferredSave();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  loginForm();
  await act(async () => press('로그인'));
  expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);

  mountProfile();
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  await act(async () => save.finish());
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
  expect(alert).not.toHaveBeenCalled();
});

test('refresh token 저장 중 로그인 화면을 떠난 뒤 삭제에 실패하면 로그인을 완료한다', async () => {
  const fetchMock = mockLoginFetch().mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse)),
  );
  const save = deferredSave();
  jest
    .mocked(SecureStore.deleteItemAsync)
    .mockRejectedValueOnce(new Error('keychain unavailable'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  loginForm();
  await act(async () => press('로그인'));

  mountProfile();
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse.guardian)),
  );
  await act(async () => save.finish());

  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(screen.root.findAllByType(Redirect)).toHaveLength(0);
  expect(text()).toContain('보리네');
  expect(alert).not.toHaveBeenCalled();
});
