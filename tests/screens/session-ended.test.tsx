import { expect, jest, test } from '@jest/globals';
import * as SecureStore from 'expo-secure-store';
import { act } from 'react-test-renderer';
import { guardianKeys } from '@/api/guardians';
import { answers, openApp, problem } from './app';
import { flush, press, screen, text, waitFor } from './helpers';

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

const RELOGIN = '로그인이 풀렸어요.';
const onLogin = () =>
  screen.root.findAll((node) => node.props.accessibilityLabel === '이메일')
    .length > 0;

/** 열려 있던 창이 사라지기를 기다린 뒤에 뜬다. */
async function dialogShown() {
  await act(() => new Promise((done) => setTimeout(done, 250)));
  expect(text()).toContain(RELOGIN);
}

/** 로그인한 채로 내 정보를 보다가 다시 조회한다. */
async function reloadProfile(answerMe: () => Response) {
  const client = await openApp({ stored: 'fixture-stored' });
  press('내 정보');
  await flush();
  expect(text()).toContain('보리네');
  answers['/api/guardians/me'] = answerMe;
  await act(async () => {
    void client.invalidateQueries({ queryKey: guardianKeys.all });
  });
}

test('보던 중에 세션이 끝나면 알림 창이 뜨고 뒤에 내 정보가 보이지 않는다', async () => {
  await reloadProfile(() => problem(401, 'AUTH_TOKEN_INVALID'));

  await dialogShown();
  expect(text()).toContain('다시 로그인해 주세요');
  expect(text()).not.toContain('보리네');
  expect(onLogin()).toBe(false);
});

test('로그인하기를 누르면 로그인으로 가고 알림 창은 한 번만 뜬다', async () => {
  await reloadProfile(() => problem(401, 'AUTH_TOKEN_INVALID'));
  await dialogShown();

  press('로그인하기');
  await waitFor(() => expect(onLogin()).toBe(true));
  // 창이 서서히 사라진다.
  await act(() => new Promise((done) => setTimeout(done, 250)));
  expect(text()).not.toContain(RELOGIN);
});

test('새 토큰을 기기에 저장하지 못해도 같은 알림 창이 뜬다', async () => {
  await reloadProfile(() => {
    // 앱을 열 때의 저장은 끝났다. 이번 갱신은 저장에 실패한다.
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error());
    return problem(401, 'AUTH_TOKEN_EXPIRED');
  });
  await dialogShown();
});

test('확인 창을 보던 중에 세션이 끝나면 그 창을 닫고 알림 창만 띄운다', async () => {
  const client = await openApp({ stored: 'fixture-stored' });
  press('내 정보');
  await flush();
  press('탈퇴');
  expect(text()).toContain('정말 탈퇴할까요?');
  answers['/api/guardians/me'] = () => problem(401, 'AUTH_TOKEN_INVALID');
  await act(async () => {
    void client.invalidateQueries({ queryKey: guardianKeys.all });
  });
  await dialogShown();
  expect(text()).not.toContain('정말 탈퇴할까요?');
});

test.each([
  ['ACCOUNT_RESTRICTED', '이용이 정지된 계정이라 로그인할 수 없어요.'],
  ['ACCOUNT_WITHDRAWN', '탈퇴한 계정이라 로그인할 수 없어요.'],
])(
  '보던 중에 %s를 받으면 로그인 화면에 이유가 보인다',
  async (code, message) => {
    await reloadProfile(() => problem(403, code));
    await waitFor(() => expect(onLogin()).toBe(true));
    expect(text()).toContain(message);
    expect(text()).not.toContain(RELOGIN);
  },
);

test('앱을 열 때 저장된 로그인이 거부되면 로그인에서 짧게 알린다', async () => {
  await openApp({
    stored: 'fixture-stored',
    refresh: () => problem(401, 'AUTH_REFRESH_INVALID'),
  });
  await waitFor(() => expect(onLogin()).toBe(true));
  expect(text()).toContain('다시 로그인해 주세요');
  expect(text()).not.toContain(RELOGIN);
});

test('탈퇴하면 로그인에서 탈퇴했다고 짧게 알린다', async () => {
  await openApp({ stored: 'fixture-stored' });
  press('내 정보');
  await flush();
  answers['/api/guardians/me/withdraw'] = () =>
    new Response(null, { status: 204 });
  press('탈퇴');
  await act(async () => press('탈퇴하기'));
  await waitFor(() => expect(onLogin()).toBe(true));
  expect(text()).toContain('탈퇴했어요');
});

test('직접 로그아웃하면 아무것도 알리지 않는다', async () => {
  await openApp({ stored: 'fixture-stored' });
  press('내 정보');
  await flush();
  press('로그아웃');
  const confirm = screen.root
    .findAll(
      (node) =>
        typeof node.props.onPress === 'function' &&
        node.props.accessibilityLabel === '로그아웃',
    )
    .at(-1)!;
  await act(async () => confirm.props.onPress());
  await waitFor(() => expect(onLogin()).toBe(true));
  expect(text()).not.toMatch(/다시 로그인|탈퇴했어요/);
});
