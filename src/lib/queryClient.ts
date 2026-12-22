import {
  QueryClient,
  type DefaultOptions,
  type Query,
} from '@tanstack/react-query';
import { RequestError } from '@/api/requestError';

const MAX_RETRIES = 2;

/** 토큰 갱신이 실패해서 생긴 오류인지 본다. */
export function isRefreshFailure(error: unknown) {
  return error instanceof RequestError && error.refreshFailed;
}

/**
 * 다시 보내도 결과가 바뀔 수 있는 실패만 재시도한다. 통신 실패와 5xx다.
 * 토큰 갱신 실패에서 온 오류는 재시도하지 않는다. 같은 refresh 토큰을 다시 보내게 되기 때문이다.
 */
export function shouldRetry(failureCount: number, error: unknown) {
  if (failureCount >= MAX_RETRIES) return false;
  if (!(error instanceof RequestError) || error.refreshFailed) return false;
  return (
    error.kind === 'network-error' ||
    (error.kind === 'http-error' && (error.status ?? 0) >= 500)
  );
}

// 앱 복귀·재연결·화면 진입 때의 자동 재조회도 갱신 실패 뒤에는 하지 않는다.
// 사용자가 "다시 시도"를 누를 때만 다시 보낸다.
const unlessRefreshFailed = (query: Query) =>
  !isRefreshFailure(query.state.error);

/**
 * 앱의 QueryClient를 만든다. 모듈 전역으로 두지 않고 앱·테스트가 마운트할 때 만든다.
 * overrides는 테스트처럼 기본값을 바꿔야 하는 곳에서만 쓴다.
 */
export function createQueryClient(overrides: DefaultOptions['queries'] = {}) {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // 기본값 0이면 화면을 열 때마다 다시 요청한다.
        staleTime: 60_000,
        retry: shouldRetry,
        retryOnMount: unlessRefreshFailed,
        refetchOnMount: unlessRefreshFailed,
        refetchOnWindowFocus: unlessRefreshFailed,
        refetchOnReconnect: unlessRefreshFailed,
        ...overrides,
      },
    },
  });
}
