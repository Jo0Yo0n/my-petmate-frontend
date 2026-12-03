// 화면 테스트가 함께 쓰는 렌더링·입력 도구와 로그인 fixture.
import { afterEach, jest } from '@jest/globals';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { TextInput } from 'react-native';
import LoginScreen from '../../src/app/login';
import { SessionProvider } from '../../src/auth/SessionProvider';
import { SpinnerProvider } from '../../src/components/Spinner';

export let screen: ReactTestRenderer;
export function mount(component: React.ReactElement) {
  act(() => {
    screen = create(
      <SessionProvider>
        <SpinnerProvider>{component}</SpinnerProvider>
      </SessionProvider>,
    );
  });
}
export function press(label: string) {
  const button = screen.root.findAll(
    (node) =>
      typeof node.props.onPress === 'function' &&
      node.props.accessibilityLabel === label,
  )[0];
  if (!button) throw new Error(`Button missing: ${label}`);
  act(() => {
    button.props.onPress();
  });
}
export function input(label: string, value: string) {
  act(() =>
    screen.root
      .findAllByType(TextInput)
      .find((node) => node.props.accessibilityLabel === label)!
      .props.onChangeText(value),
  );
}
export function text() {
  return JSON.stringify(screen.toJSON());
}
afterEach(() => {
  act(() => screen?.unmount());
  jest.clearAllMocks();
  jest.useRealTimers();
});

const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;

export function mockLoginFetch() {
  process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:8080';
  return jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response('{}'));
}

afterEach(() => {
  jest.restoreAllMocks();
  if (baseUrl === undefined) delete process.env.EXPO_PUBLIC_API_BASE_URL;
  else process.env.EXPO_PUBLIC_API_BASE_URL = baseUrl;
});

export function loginForm() {
  mount(<LoginScreen />);
  input('이메일', 'mate@example.com');
  input('비밀번호', 'Pass123!');
}

export const loginResponse = {
  accessToken: 'fixture-access',
  refreshToken: 'fixture-refresh',
  tokenType: 'Bearer',
  expiresIn: 900,
  refreshExpiresIn: 2592000,
  guardian: {
    id: '80f224bb-aea8-42e5-b11a-5b01f13189d2',
    email: 'mate@example.com',
    profileType: 'individual',
    gender: 'female',
    status: 'active',
    nickname: '보리네',
    discoveryStatus: 'searching',
    photoUrl: null,
    activityRegions: [
      {
        id: 'locality-id',
        path: [
          { level: 'sido', name: '서울특별시' },
          { level: 'sgg', name: '마포구' },
          { level: 'umd', name: '연남동' },
        ],
      },
    ],
    availableTimeSlots: [
      { dayOfWeek: 'sat', startTime: '09:00', endTime: '10:00' },
    ],
  },
};
