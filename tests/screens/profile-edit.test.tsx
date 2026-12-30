import { expect, jest, test } from '@jest/globals';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { act } from 'react-test-renderer';
import { TextInput } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import ProfileEditScreen from '@/app/profile-edit';
import { guardianKeys, type Guardian } from '@/api/guardians';
import { createTestQueryClient, TestSessionProvider } from '../TestProviders';
import { ToastProvider } from '@/components/Toast';
import { SpinnerProvider } from '@/components/Spinner';
import {
  flush,
  input,
  loginForm,
  loginResponse,
  mockLoginFetch,
  press,
  screen,
  text,
  waitFor,
} from './helpers';

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: jest.fn(() => ({})),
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

const ME = 'http://localhost:8080/api/guardians/me';
const requestId = 'req-01ARZ3NDEKTSV4RRFFQ69G5FAV';

function problem(status: number, code: string, fieldErrors?: object[]) {
  return new Response(
    JSON.stringify({
      type: 'urn:my-petmate:problem:fixture',
      title: 'fixture',
      detail: 'fixture',
      instance: '/api/guardians/me',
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

const json = (body: unknown) => new Response(JSON.stringify(body));
const edited = (guardian: object) => ({
  ...loginResponse.guardian,
  ...guardian,
});

/** 로그인한 뒤 수정 화면을 연다. 호출 0번은 로그인, 이후는 수정 화면의 요청이다. */
async function openEdit(guardian: object = {}) {
  const fetchMock = mockLoginFetch();
  jest.mocked(SecureStore.setItemAsync).mockResolvedValue();
  fetchMock.mockResolvedValueOnce(
    json({ ...loginResponse, guardian: edited(guardian) }),
  );
  const client = createTestQueryClient();
  loginForm(client);
  await act(async () => press('로그인'));
  show();
  return { fetchMock, client };
}

function show(key = 'edit') {
  act(() => {
    screen.update(
      <TestSessionProvider>
        <SpinnerProvider>
          <ToastProvider>
            <ProfileEditScreen key={key} />
          </ToastProvider>
        </SpinnerProvider>
      </TestSessionProvider>,
    );
  });
}

const patchBody = (fetchMock: jest.SpiedFunction<typeof fetch>, call = 1) =>
  JSON.parse(String(fetchMock.mock.calls[call][1]?.body));

const mockRegions = (fetchMock: jest.SpiedFunction<typeof fetch>) =>
  fetchMock.mockImplementation(async () => json({ items: [] }));

const count = (label: string) =>
  screen.root.findAllByProps({ accessibilityLabel: label }).length;

const nicknameValue = () =>
  screen.root
    .findAllByType(TextInput)
    .find((node) => node.props.accessibilityLabel === '닉네임')!.props.value;

test('서버 값이 처음 값으로 보이고 저장하면 새 값이 내 정보에 반영된다', async () => {
  const { fetchMock } = await openEdit();
  expect(nicknameValue()).toBe('보리네');
  expect(text()).toContain('연남동');

  input('닉네임', '새보리');
  fetchMock.mockResolvedValueOnce(json(edited({ nickname: '새보리' })));
  await act(async () => press('저장'));

  expect(fetchMock.mock.calls[1][0]).toBe(ME);
  expect(fetchMock.mock.calls[1][1]?.method).toBe('PATCH');
  expect(patchBody(fetchMock)).toEqual({
    profileType: 'individual',
    gender: 'female',
    discoveryStatus: 'searching',
    nickname: '새보리',
    activityRegionIds: ['locality-id'],
    // 09~10시로 저장된 예전 값은 겹치는 시간대인 오전으로 맞춘다.
    availableTimeSlots: [
      { dayOfWeek: 'sat', startTime: '09:00', endTime: '12:00' },
    ],
  });
  expect(router.back).toHaveBeenCalledTimes(1);

  show('again');
  expect(nicknameValue()).toBe('새보리');
});

test('취소하면 요청을 보내지 않고 원래 값이 남는다', async () => {
  const { fetchMock } = await openEdit();
  input('닉네임', '바꾸는 중');
  press('취소');
  expect(text()).toContain('저장하지 않고 나갈까요?');
  expect(router.back).not.toHaveBeenCalled();
  press('나가기');

  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(router.back).toHaveBeenCalledTimes(1);
  show('again');
  expect(nicknameValue()).toBe('보리네');
});

test('성별이 없는 계정은 개인으로 바꿀 때만 성별을 고르고 안내를 본다', async () => {
  const { fetchMock } = await openEdit({ profileType: 'couple', gender: null });
  expect(text()).not.toContain('성별');

  press('개인');
  expect(text()).toContain('나중에 바꿀 수 없어요.');
  await act(async () => press('저장'));
  expect(text()).toContain('성별을 골라 주세요.');
  expect(fetchMock).toHaveBeenCalledTimes(1);

  press('남성');
  fetchMock.mockResolvedValueOnce(
    json(edited({ profileType: 'individual', gender: 'male' })),
  );
  await act(async () => press('저장'));
  expect(patchBody(fetchMock)).toMatchObject({
    profileType: 'individual',
    gender: 'male',
  });
});

test('저장된 성별은 글로만 보이고 그대로 보낸다', async () => {
  const { fetchMock } = await openEdit();
  expect(text()).toContain('성별은 여성으로 저장되어 있고 바꿀 수 없어요.');
  expect(count('남성')).toBe(0);

  fetchMock.mockResolvedValueOnce(json(edited({})));
  await act(async () => press('저장'));
  expect(patchBody(fetchMock).gender).toBe('female');
});

test('커플로 바꾸면 성별 없이 보내고 저장된 성별은 서버가 보존한다', async () => {
  const { fetchMock } = await openEdit();
  press('커플');
  expect(text()).not.toContain('성별');

  fetchMock.mockResolvedValueOnce(
    json(edited({ profileType: 'couple', gender: 'female' })),
  );
  await act(async () => press('저장'));
  expect(patchBody(fetchMock)).not.toHaveProperty('gender');
  expect(patchBody(fetchMock).profileType).toBe('couple');
});

test('쉬는 중이면 동네와 시간을 숨기고 보내지 않는다', async () => {
  const { fetchMock } = await openEdit({ discoveryStatus: 'paused' });
  expect(text()).toContain('찾기를 켜면 동네와 시간도 바꿀 수 있어요.');
  expect(count('동네, 연남동, 고르기')).toBe(0);

  fetchMock.mockResolvedValueOnce(json(edited({ discoveryStatus: 'paused' })));
  await act(async () => press('저장'));
  const body = patchBody(fetchMock);
  expect(body.discoveryStatus).toBe('paused');
  expect(body).not.toHaveProperty('activityRegionIds');
  expect(body).not.toHaveProperty('availableTimeSlots');
});

test('스위치에서 넘어오면 비어 있는 줄을 보여 주고, 저장하면 찾기도 함께 켠다', async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ find: 'on' });
  const { fetchMock } = await openEdit({
    discoveryStatus: 'paused',
    availableTimeSlots: [],
  });
  await act(async () => press('저장'));
  expect(text()).toContain('산책 시간을 한 칸 이상 골라 주세요.');
  expect(fetchMock).toHaveBeenCalledTimes(1);

  press('산책 시간, 골라 주세요');
  press('주말 저녁 18시부터 21시');
  press('완료');
  expect(text()).not.toContain('산책 시간을 한 칸 이상 골라 주세요.');
  fetchMock.mockResolvedValueOnce(json(edited({})));
  await act(async () => press('저장'));
  expect(patchBody(fetchMock)).toMatchObject({
    discoveryStatus: 'searching',
    activityRegionIds: ['locality-id'],
    availableTimeSlots: [
      { dayOfWeek: 'sat', startTime: '18:00', endTime: '21:00' },
      { dayOfWeek: 'sun', startTime: '18:00', endTime: '21:00' },
    ],
  });
  jest.mocked(useLocalSearchParams).mockReturnValue({});
});

test('동네 화면에서 완료를 눌러도 요청을 보내지 않고, 뒤로는 수정 화면으로 간다', async () => {
  const { fetchMock } = await openEdit();
  mockRegions(fetchMock);
  press('동네, 연남동, 고르기');
  expect(text()).toContain('어느 동네에서 산책하나요?');
  expect(text()).not.toContain('단계 중');
  await flush();
  press('연남동 빼기');
  press('완료');
  press('동네, 골라 주세요');
  press('뒤로');
  expect(router.back).not.toHaveBeenCalled();
  expect(nicknameValue()).toBe('보리네');
  expect(
    fetchMock.mock.calls.filter(([, init]) => init?.method === 'PATCH'),
  ).toHaveLength(0);
});

test('GENDER_CHANGE_NOT_ALLOWED는 알리고 다시 조회하며 자동으로 다시 보내지 않는다', async () => {
  const { fetchMock } = await openEdit({
    profileType: 'couple',
    gender: null,
  });
  press('개인');
  press('여성');
  fetchMock.mockResolvedValueOnce(problem(409, 'GENDER_CHANGE_NOT_ALLOWED'));
  fetchMock.mockResolvedValueOnce(
    json(edited({ profileType: 'couple', gender: 'male' })),
  );
  await act(async () => press('저장'));

  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(fetchMock.mock.calls[2][1]?.method ?? 'GET').toBe('GET');
  expect(text()).toContain('성별이 이미 저장되어 있어요');
  expect(router.back).not.toHaveBeenCalled();
  expect(nicknameValue()).toBe('보리네');
  // 다시 받은 서버 값의 성별을 글로 보여 준다.
  expect(text()).toContain('성별은 남성으로 저장되어 있고');
});

test('서버가 닉네임 형식 오류를 보내면 필드에 보이고 입력이 남는다', async () => {
  const { fetchMock } = await openEdit();
  input('닉네임', '중복닉');
  fetchMock.mockResolvedValueOnce(
    problem(400, 'VALIDATION_FAILED', [
      { field: 'nickname', reason: '닉네임 형식이 올바르지 않아요.' },
    ]),
  );
  await act(async () => press('저장'));

  expect(text()).toContain('닉네임 형식이 올바르지 않아요.');
  expect(nicknameValue()).toBe('중복닉');
  expect(router.back).not.toHaveBeenCalled();
});

test('닉네임이 이미 사용 중이면 닉네임 칸에 알리고 다시 조회하지 않는다', async () => {
  const { fetchMock } = await openEdit();
  input('닉네임', '중복닉');
  fetchMock.mockResolvedValueOnce(problem(409, 'NICKNAME_ALREADY_EXISTS'));
  await act(async () => press('저장'));

  expect(text()).toContain('이미 사용 중인 닉네임이에요.');
  expect(nicknameValue()).toBe('중복닉');
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(router.back).not.toHaveBeenCalled();
});

test('다른 409(STATE_CONFLICT)는 성별 안내 없이 저장 실패로 안내한다', async () => {
  const { fetchMock } = await openEdit();
  fetchMock.mockResolvedValueOnce(problem(409, 'STATE_CONFLICT'));
  await act(async () => press('저장'));
  expect(text()).toContain('저장하지 못했어요');
  expect(text()).not.toContain('성별이 이미 저장되어 있어요');
});

test('닉네임이 너무 짧으면 요청을 보내지 않는다', async () => {
  const { fetchMock } = await openEdit();
  input('닉네임', '가');
  await act(async () => press('저장'));
  expect(text()).toContain('2~20자로 써 주세요.');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('통신 실패는 알리고 입력을 남겨 같은 요청을 다시 보낼 수 있다', async () => {
  const { fetchMock } = await openEdit();
  input('닉네임', '새보리');
  fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
  fetchMock.mockResolvedValueOnce(json(edited({})));
  await act(async () => press('저장'));
  expect(text()).toContain('저장하지 못했어요');
  expect(nicknameValue()).toBe('새보리');
  expect(router.back).not.toHaveBeenCalled();

  fetchMock.mockResolvedValueOnce(json(edited({ nickname: '새보리' })));
  await act(async () => press('저장'));
  expect(fetchMock).toHaveBeenCalledTimes(4);
  expect(patchBody(fetchMock, 3)).toEqual(patchBody(fetchMock, 1));
  expect(router.back).toHaveBeenCalledTimes(1);
});

test('계약과 다른 2xx 응답은 저장 실패로 안내한다', async () => {
  const { fetchMock } = await openEdit();
  fetchMock.mockResolvedValueOnce(json({ nickname: '모양이 틀려요' }));
  await act(async () => press('저장'));
  expect(text()).toContain('저장하지 못했어요');
  expect(router.back).not.toHaveBeenCalled();
});

/** 수정 화면만 없앤다. 내 정보로 돌아가거나 스와이프로 나가는 것과 같다. */
function leaveScreen() {
  act(() => {
    screen.update(
      <TestSessionProvider>
        <SpinnerProvider>{null}</SpinnerProvider>
      </TestSessionProvider>,
    );
  });
}

test('저장에 실패하면 바로 내 정보를 다시 조회하고 입력 중인 값은 덮지 않는다', async () => {
  const { fetchMock } = await openEdit();
  input('닉네임', '새보리');
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
  fetchMock.mockResolvedValueOnce(json(edited({ nickname: '서버 값' })));
  await act(async () => press('저장'));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  expect(fetchMock.mock.calls[2][0]).toBe(ME);
  await flush();
  expect(nicknameValue()).toBe('새보리');

  // 나갈 때 다시 조회하지 않는다.
  press('취소');
  press('나가기');
  leaveScreen();
  await flush();
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(router.back).toHaveBeenCalledTimes(1);
});

test('저장이 갱신 실패로 끝나면 같은 refresh를 다시 보내지 않는다', async () => {
  const { fetchMock } = await openEdit();
  fetchMock.mockResolvedValueOnce(problem(401, 'AUTH_TOKEN_EXPIRED'));
  fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
  await act(async () => press('저장'));
  await flush();

  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    'http://localhost:8080/api/auth/login',
    ME,
    'http://localhost:8080/api/auth/refresh',
  ]);
  expect(text()).toContain('저장하지 못했어요');
});

test('저장 중에 화면을 떠나도 요청은 끝까지 가고 응답이 내 정보에 반영된다', async () => {
  const { fetchMock, client } = await openEdit();
  let resolveSave!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(
    new Promise((done) => {
      resolveSave = done;
    }),
  );
  await act(async () => press('저장'));
  leaveScreen();
  await act(async () =>
    resolveSave(json(edited({ nickname: '떠난 뒤 저장' }))),
  );
  await flush();

  const cached = client.getQueriesData<Guardian>({
    queryKey: guardianKeys.all,
  });
  expect(cached.map(([, data]) => data?.nickname)).toEqual(['떠난 뒤 저장']);
  // 화면이 없으므로 이동은 하지 않는다.
  expect(router.back).not.toHaveBeenCalled();
});

test('저장에 성공하고 나가면 다시 조회하지 않는다', async () => {
  const { fetchMock } = await openEdit();
  fetchMock.mockResolvedValueOnce(json(edited({})));
  await act(async () => press('저장'));
  leaveScreen();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('아무것도 보내지 않고 나가면 다시 조회하지 않는다', async () => {
  const { fetchMock } = await openEdit();
  press('취소');
  leaveScreen();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('고친 내용이 없으면 왼쪽 위 뒤로는 묻지 않고 나간다', async () => {
  const { fetchMock } = await openEdit();
  press('뒤로');

  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(router.back).toHaveBeenCalledTimes(1);
});

test('저장 중에 다시 눌러도 요청은 한 번이다', async () => {
  const { fetchMock } = await openEdit();
  fetchMock.mockReturnValueOnce(new Promise(() => {}));
  // 저장 요청은 다음 마이크로태스크에 나간다.
  await act(async () => press('저장'));
  press('저장하는 중');
  await flush();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('성별 충돌 뒤 내 정보를 불러오지 못하면 불러왔다고 알리지 않는다', async () => {
  const { fetchMock } = await openEdit({
    profileType: 'couple',
    gender: null,
  });
  press('개인');
  press('여성');
  fetchMock.mockResolvedValueOnce(problem(409, 'GENDER_CHANGE_NOT_ALLOWED'));
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
  await act(async () => press('저장'));

  expect(text()).toContain('성별이 이미 저장되어 있어요');
  expect(text()).not.toContain('불러왔어요');
  expect(text()).toContain('불러오지 못했어요');
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

test('저장이 401로 세션을 끝내면 안내를 겹치지 않고 로그인으로 보낸다', async () => {
  const { fetchMock } = await openEdit();
  fetchMock.mockResolvedValueOnce(problem(401, 'AUTH_TOKEN_INVALID'));
  await act(async () => press('저장'));

  expect(screen.root.findByType(Redirect).props.href).toBe('/login');
  expect(router.back).not.toHaveBeenCalled();
});
