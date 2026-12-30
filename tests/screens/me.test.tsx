import { expect, jest, test } from '@jest/globals';
import { Redirect, router } from 'expo-router';
import { act } from 'react-test-renderer';
import { Alert, TextInput } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import LoginScreen from '@/app/login';
import ProfileScreen from '@/app/profile';
import type { QueryClient } from '@tanstack/react-query';
import { guardianKeys } from '@/api/guardians';
import { createTestQueryClient, TestSessionProvider } from '../TestProviders';
import { Spinner, SpinnerProvider } from '@/components/Spinner';
import {
  loginForm,
  loginResponse,
  flush,
  mockLoginFetch,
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

test('중복 제출 없이 로그인하면 내 정보가 로그인 응답 값으로 바로 보인다', async () => {
  const fetchMock = mockLoginFetch();
  let resolve!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  loginForm();
  const button = () =>
    screen.root.findAllByProps({ accessibilityLabel: '로그인' })[0];
  const password = screen.root
    .findAllByType(TextInput)
    .find((node) => node.props.accessibilityLabel === '비밀번호')!;
  // useMutation은 요청 함수를 다음 마이크로태스크에 부른다.
  await act(async () => {
    button().props.onPress();
    password.props.onSubmitEditing();
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(button().props.disabled).toBe(true);
  expect(screen.root.findByType(Spinner).props.label).toBe('로그인 중이에요');

  await act(async () => resolve(new Response(JSON.stringify(loginResponse))));
  expect(screen.root.findByType(Redirect).props.href).toBe('/profile');

  // 로그인 응답의 보호자 정보가 캐시에 있어 내 정보를 다시 조회하지 않는다.
  act(() => {
    screen.update(
      <TestSessionProvider>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </TestSessionProvider>,
    );
  });
  expect(text()).toContain('보리네');
  expect(screen.root.findAllByType(Spinner)).toHaveLength(0);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

// 로그인한 뒤 내 정보 화면을 연다. 화면을 그리기 전에 prepare로 캐시를 바꿀 수 있다.
async function openProfile(prepare: (client: QueryClient) => void) {
  const fetchMock = mockLoginFetch().mockResolvedValueOnce(
    new Response(JSON.stringify(loginResponse)),
  );
  const client = createTestQueryClient();
  loginForm(client);
  await act(async () => press('로그인'));
  let resolveProfile!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(
    new Promise((done) => {
      resolveProfile = done;
    }),
  );
  prepare(client);
  act(() => {
    screen.update(
      <TestSessionProvider client={client}>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </TestSessionProvider>,
    );
  });
  await flush();
  return { fetchMock, resolveProfile };
}

test('캐시가 없으면 빈 면을 보이고, 조회 실패 뒤 다시 시도해 서버 응답을 표시한다', async () => {
  // 화면을 오래 떠나 있으면 캐시가 지워진다.
  const { fetchMock, resolveProfile } = await openProfile((client) =>
    client.removeQueries({ queryKey: guardianKeys.all }),
  );
  // 0.3초 안에 오지 않으면 내용이 들어올 자리에 빈 면을 둔다.
  await act(() => new Promise((done) => setTimeout(done, 350)));
  expect(text()).toContain('불러오는 중');
  expect(text()).not.toContain('보리네');
  expect(fetchMock.mock.calls[1][0]).toBe(
    'http://localhost:8080/api/guardians/me',
  );
  expect(
    new Headers(fetchMock.mock.calls[1][1]?.headers).get('Authorization'),
  ).toBe('Bearer fixture-access');
  await act(async () => resolveProfile(new Response(null, { status: 500 })));
  await waitFor(() => expect(text()).toContain('불러오지 못했어요'));
  expect(text()).not.toContain('보리네');
  fetchMock.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        ...loginResponse.guardian,
        nickname: '조회한 닉네임',
      }),
    ),
  );
  await act(async () => press('다시 시도'));
  await waitFor(() => expect(text()).toContain('조회한 닉네임'));
  expect(text()).not.toContain('불러오지 못했어요');
  expect(text()).toContain('개인, 여성');
  expect(text()).toContain('연남동');
  expect(text()).toContain('토요일 오전');
  expect(text()).toContain('mate@example.com');
  expect(text()).not.toContain('fixture-access');
  expect(text()).not.toContain('fixture-refresh');
  expect(fetchMock).toHaveBeenCalledTimes(3);

  act(() => screen.unmount());
  mount(<ProfileScreen />);
  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
});

test('오래된 캐시를 다시 조회하다 실패하면 정보를 남기고 다시 시도를 보여 준다', async () => {
  const { resolveProfile } = await openProfile((client) => {
    void client.invalidateQueries({ queryKey: guardianKeys.all });
  });
  expect(text()).toContain('보리네');
  await act(async () => resolveProfile(new Response(null, { status: 500 })));
  await waitFor(() => expect(text()).toContain('연결이 끊겼어요.'));
  expect(text()).toContain('보리네');
  expect(
    screen.root.findAll(
      (node) =>
        node.props.accessibilityLabel === '다시 시도' &&
        typeof node.props.onPress === 'function',
    ).length,
  ).toBeGreaterThan(0);
});

test('내 정보 조회가 세션 거부를 받으면 화면을 떠난 뒤 로그인 화면에서 안내를 한 번 보여 준다', async () => {
  const fetchMock = mockLoginFetch();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.mocked(SecureStore.setItemAsync).mockResolvedValue();
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(loginResponse)));
  const client = createTestQueryClient();
  loginForm(client);
  await act(async () => press('로그인'));

  const requestId = 'req-01ARZ3NDEKTSV4RRFFQ69G5FAV';
  fetchMock.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        type: 'urn:my-petmate:problem:auth-token-invalid',
        title: 'fixture',
        detail: 'fixture',
        instance: '/api/guardians/me',
        status: 401,
        code: 'AUTH_TOKEN_INVALID',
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
  await act(async () => {
    screen.update(
      <TestSessionProvider client={client}>
        <SpinnerProvider>
          <ProfileScreen />
        </SpinnerProvider>
      </TestSessionProvider>,
    );
    // 오래된 캐시라서 내 정보를 다시 조회한다.
    void client.invalidateQueries({ queryKey: guardianKeys.all });
  });
  await waitFor(() =>
    expect(screen.root.findByType(Redirect).props.href).toBe('/login'),
  );
  expect(alert).not.toHaveBeenCalled();

  await act(async () => {
    screen.update(
      <TestSessionProvider>
        <SpinnerProvider>
          <LoginScreen />
        </SpinnerProvider>
      </TestSessionProvider>,
    );
  });
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert).toHaveBeenCalledWith(
    '로그인 필요',
    '세션이 종료됐어요. 다시 로그인해 주세요.',
  );
});

const slot = (dayOfWeek: string, startTime: string, endTime: string) => ({
  dayOfWeek,
  startTime,
  endTime,
});

async function openWithSlots(availableTimeSlots: object[]) {
  await openProfile((client) =>
    client.setQueriesData({ queryKey: guardianKeys.all }, (old?: object) => ({
      ...old,
      availableTimeSlots,
    })),
  );
}

test('산책 시간을 시간대마다 한 줄로 보여 준다', async () => {
  await openWithSlots([
    slot('sat', '09:00', '12:00'),
    slot('sun', '09:00', '12:00'),
    slot('mon', '18:00', '21:00'),
    slot('wed', '18:00', '21:00'),
  ]);
  expect(text()).toContain('주말 오전');
  expect(text()).toContain('월, 수 저녁');
  expect(text()).not.toContain('요일 모두 보기');
});

test('줄인 시간은 요일 모두 보기로 볼 수 있다', async () => {
  await openWithSlots(
    ['mon', 'tue', 'wed', 'sat'].map((day) => slot(day, '06:00', '09:00')),
  );
  expect(text()).toContain('일주일에 4일 아침');
  press('요일 모두 보기');
  expect(text()).toContain('아침 월, 화, 수, 토');
});

test('내 정보에서 약관과 처리방침, 수정 화면을 연다', async () => {
  await openWithSlots([]);
  expect(text()).toContain('아직 고르지 않았어요');
  press('이용약관');
  press('개인정보 처리방침');
  press('수정');
  expect(jest.mocked(router.push).mock.calls).toEqual([
    ['/legal/terms'],
    ['/legal/privacy'],
    ['/profile-edit'],
  ]);
});
