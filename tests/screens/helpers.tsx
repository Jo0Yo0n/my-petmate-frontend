// 화면 테스트가 함께 쓰는 렌더링·입력 도구와 로그인 fixture.
import { afterEach, jest } from '@jest/globals';
import type { QueryClient } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { TextInput } from 'react-native';
import LoginScreen from '@/app/login';
import { clearTestQueryClients, TestSessionProvider } from '../TestProviders';

export let screen: ReactTestRenderer;
export function mount(component: React.ReactElement, client?: QueryClient) {
  act(() => {
    screen = create(
      <TestSessionProvider client={client}>{component}</TestSessionProvider>,
    );
  });
}
/** 직접 띄운 화면을 이 파일의 도구로 다루고, 테스트가 끝나면 닫게 한다. */
export function adopt(renderer: ReactTestRenderer) {
  screen = renderer;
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
/** 진행 중이면 그 버튼이 읽어 주는 말로 바뀌고 눌리지 않는다. */
export const isBusy = (label: string) =>
  screen.root.findAll(
    (node) =>
      typeof node.type === 'string' &&
      node.props.accessibilityLabel === label &&
      node.props.accessibilityState?.busy === true,
  ).length > 0;
export function text() {
  return JSON.stringify(screen.toJSON());
}
afterEach(() => {
  act(() => screen?.unmount());
  clearTestQueryClients();
  jest.clearAllMocks();
  jest.useRealTimers();
});

const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;

/** 화면의 비동기 응답이 반영될 때까지 기다린다. */
export async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/**
 * 단언이 통과할 때까지 한 틱씩 기다린다. 끝내 실패하면 마지막 오류를 던진다.
 * Query 캐시는 변경을 다음 틱에 알리므로, 응답이 몇 틱 뒤에 화면에 오는지 고정하지 않는다.
 */
export async function waitFor(assertion: () => void, ticks = 20) {
  for (let tick = 0; ; tick += 1) {
    try {
      assertion();
      return;
    } catch (error) {
      if (tick >= ticks) throw error;
      await flush();
    }
  }
}

const region = (id: string, name: string, level: string) => ({
  id,
  name,
  level,
});
const regionTree: Record<string, ReturnType<typeof region>[]> = {
  '': [region('seoul', '서울특별시', 'sido')],
  seoul: [region('mapo', '마포구', 'sgg')],
  mapo: ['망원동', '연남동', '합정동', '서교동'].map((name) =>
    region(name, name, 'umd'),
  ),
};

export function mockRegionFetch() {
  process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:8080';
  return jest.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const parentId = new URL(String(url)).searchParams.get('parentId') ?? '';
    return new Response(JSON.stringify({ items: regionTree[parentId] ?? [] }));
  });
}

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

export function loginForm(client?: QueryClient) {
  mount(<LoginScreen />, client);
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
