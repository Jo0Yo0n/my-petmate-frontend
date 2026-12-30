// 실제 라우터로 앱 전체를 띄운다. 화면 사이의 이동을 확인하는 테스트만 쓴다.
import { jest } from '@jest/globals';
import { ExpoRoot } from 'expo-router';
import { inMemoryContext } from 'expo-router/build/testing-library/context-stubs';
import * as SecureStore from 'expo-secure-store';
import { act, create } from 'react-test-renderer';
import * as queryClient from '@/lib/queryClient';
import { createTestQueryClient } from '../TestProviders';
import { adopt, flush, loginResponse } from './helpers';

const context = inMemoryContext({
  _layout: require('@/app/_layout'),
  index: require('@/app/index'),
  login: require('@/app/login'),
  signup: require('@/app/signup'),
  'legal/[doc]': require('@/app/legal/[doc]'),
  'profile-edit': require('@/app/profile-edit'),
  '(tabs)/_layout': require('@/app/(tabs)/_layout'),
  '(tabs)/recommend': require('@/app/(tabs)/recommend'),
  '(tabs)/match': require('@/app/(tabs)/match'),
  '(tabs)/dogs': require('@/app/(tabs)/dogs'),
  '(tabs)/profile': require('@/app/(tabs)/profile'),
});

type Answer = Response | Error;
export const ok = (body: unknown) => new Response(JSON.stringify(body));
export function problem(status: number, code: string) {
  const requestId = 'req-01ARZ3NDEKTSV4RRFFQ69G5FAV';
  return new Response(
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

/** 경로마다 다음에 줄 응답. 정하지 않은 요청은 통신 실패가 된다. */
export let answers: Record<string, () => Answer>;
export let requests: string[];

/** stored는 기기에 저장된 refresh token이다. 있으면 로그인한 채로 앱을 연다. */
export async function openApp({
  stored,
  refresh = () =>
    ok({ accessToken: 'fixture-access', refreshToken: 'fixture-refresh' }),
}: { stored?: string; refresh?: () => Response } = {}) {
  process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:8080';
  requests = [];
  answers = {
    '/api/auth/login': () => ok(loginResponse),
    '/api/auth/logout': () => new Response(null, { status: 204 }),
    '/api/auth/refresh': refresh,
    '/api/guardians/me': () => ok(loginResponse.guardian),
  };
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(stored ?? null);
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const { pathname } = new URL(String(url));
    requests.push(pathname);
    const answer = answers[pathname]?.() ?? new Error('unexpected request');
    if (answer instanceof Error) throw answer;
    return answer;
  });
  const client = createTestQueryClient();
  jest.spyOn(queryClient, 'createQueryClient').mockReturnValue(client);
  await act(async () => {
    adopt(create(<ExpoRoot context={context} location="/" />));
  });
  await flush();
  return client;
}
