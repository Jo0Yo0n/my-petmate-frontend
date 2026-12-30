import { expect, jest, test } from '@jest/globals';
import { router } from 'expo-router';
import { act } from 'react-test-renderer';
import ProfileScreen from '@/app/(tabs)/profile';
import { ToastProvider } from '@/components/Toast';
import { TestSessionProvider } from '../TestProviders';
import { SpinnerProvider } from '@/components/Spinner';
import {
  flush,
  loginForm,
  loginResponse,
  mockLoginFetch,
  press,
  screen,
  text,
} from './helpers';
import { tap } from '../components/touch';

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

const LABEL = '산책 친구 찾기';
const json = (body: unknown) => new Response(JSON.stringify(body));
const guardianOf = (patch: object) => ({ ...loginResponse.guardian, ...patch });
const isOn = () =>
  screen.root.findAll(
    (node) =>
      typeof node.type === 'string' && node.props.accessibilityLabel === LABEL,
  )[0].props.accessibilityState.checked;

async function openProfile(patch: object = {}) {
  const fetchMock = mockLoginFetch().mockResolvedValueOnce(
    json({ ...loginResponse, guardian: guardianOf(patch) }),
  );
  loginForm();
  await act(async () => press('로그인'));
  act(() =>
    screen.update(
      <TestSessionProvider>
        <SpinnerProvider>
          <ToastProvider>
            <ProfileScreen />
          </ToastProvider>
        </SpinnerProvider>
      </TestSessionProvider>,
    ),
  );
  return fetchMock;
}
const patches = (fetchMock: Awaited<ReturnType<typeof openProfile>>) =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'PATCH')
    .map(([, init]) => JSON.parse(String(init!.body)));

test('스위치를 켜면 저장된 동네와 시간을 함께 보낸다', async () => {
  const fetchMock = await openProfile({ discoveryStatus: 'paused' });
  expect(isOn()).toBe(false);
  fetchMock.mockResolvedValueOnce(json(guardianOf({})));
  await act(async () => press(LABEL));
  await flush();
  expect(patches(fetchMock)).toEqual([
    {
      profileType: 'individual',
      gender: 'female',
      nickname: '보리네',
      discoveryStatus: 'searching',
      activityRegionIds: ['locality-id'],
      availableTimeSlots: [
        { dayOfWeek: 'sat', startTime: '09:00', endTime: '12:00' },
      ],
    },
  ]);
  expect(isOn()).toBe(true);
  expect(text()).toContain('서로의 추천에 보여요');
});

test('끄면 동네와 시간을 보내지 않는다', async () => {
  const fetchMock = await openProfile();
  fetchMock.mockResolvedValueOnce(
    json(guardianOf({ discoveryStatus: 'paused' })),
  );
  await act(async () => press(LABEL));
  await flush();
  const [body] = patches(fetchMock);
  expect(body.discoveryStatus).toBe('paused');
  expect(body).not.toHaveProperty('activityRegionIds');
  expect(body).not.toHaveProperty('availableTimeSlots');
  expect(text()).toContain('쉬는 중이라 추천에 보이지 않아요');
});

test('누르면 바로 바뀌고, 요청이 실패하면 되돌리고 알린다', async () => {
  const fetchMock = await openProfile();
  let fail!: () => void;
  fetchMock.mockReturnValueOnce(
    new Promise((_, reject) => {
      fail = () => reject(new TypeError('Network request failed'));
    }),
  );
  fetchMock.mockResolvedValueOnce(json(guardianOf({})));
  await act(async () => press(LABEL));
  await flush();
  expect(isOn()).toBe(false);
  await act(async () => fail());
  await flush();
  expect(isOn()).toBe(true);
  expect(text()).toContain('바꾸지 못했어요');
});

test.each([
  ['동네가', { activityRegions: [] }],
  ['시간이', { availableTimeSlots: [] }],
])('%s 없는데 켜면 요청하지 않고 수정 화면을 연다', async (_, patch) => {
  const fetchMock = await openProfile({ discoveryStatus: 'paused', ...patch });
  await act(async () => press(LABEL));
  expect(patches(fetchMock)).toHaveLength(0);
  expect(router.push).toHaveBeenCalledWith('/profile-edit?find=on');
  expect(isOn()).toBe(false);
});

test('스위치를 연타해도 요청은 한 번이다', async () => {
  const fetchMock = await openProfile();
  fetchMock.mockReturnValueOnce(new Promise(() => {}));
  await act(async () => {
    tap(screen, LABEL);
    tap(screen, LABEL);
  });
  await flush();
  tap(screen, LABEL);
  await flush();
  expect(patches(fetchMock)).toHaveLength(1);
});
