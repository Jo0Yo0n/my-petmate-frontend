import { expect, test } from '@jest/globals';
import { RequestError } from '@/api/requestError';
import { createQueryClient } from '@/lib/queryClient';

// 앱과 같은 재시도 규칙으로 조회하고, 쿼리 함수가 몇 번 불렸는지 센다.
async function attemptsUntilFailure(error: RequestError) {
  const client = createQueryClient({ retryDelay: 0 });
  let attempts = 0;
  await client
    .fetchQuery({
      queryKey: ['fixture'],
      queryFn: async () => {
        attempts += 1;
        throw error;
      },
    })
    .catch(() => {});
  client.clear();
  return attempts;
}

test('통신 실패는 두 번까지 다시 시도한다', async () => {
  expect(await attemptsUntilFailure(new RequestError('network-error'))).toBe(3);
});

test('5xx는 두 번까지 다시 시도한다', async () => {
  expect(await attemptsUntilFailure(new RequestError('http-error', 503))).toBe(
    3,
  );
});

test('4xx는 다시 시도하지 않는다', async () => {
  expect(await attemptsUntilFailure(new RequestError('http-error', 409))).toBe(
    1,
  );
});

test('토큰 갱신 실패에서 온 통신 실패는 다시 시도하지 않는다', async () => {
  expect(
    await attemptsUntilFailure(
      new RequestError('network-error', undefined, true),
    ),
  ).toBe(1);
});
