import { parseProblemDetail } from './parseProblemDetail';

export const DEFAULT_TIMEOUT_MS = 10_000;

type ApiRequestOptions = Omit<RequestInit, 'body'> & {
  json?: unknown;
  timeoutMs?: number;
};

export type ApiResult =
  | { kind: 'success'; data: unknown }
  | { kind: 'empty' }
  | {
      kind: 'http-error';
      error: Awaited<ReturnType<typeof parseProblemDetail>>;
    }
  | { kind: 'network-error' }
  | { kind: 'invalid-json' };

type Received = Exclude<ApiResult, { kind: 'success' | 'invalid-json' }>;

export async function apiRequest(
  path: `/api/${string}`,
  {
    json,
    headers: requestHeaders,
    signal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    ...options
  }: ApiRequestOptions = {},
): Promise<ApiResult> {
  const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (!baseUrl) {
    throw new Error('EXPO_PUBLIC_API_BASE_URL is required.');
  }

  const url = `${baseUrl.replace(/\/+$/, '')}${path}`;
  const headers = new Headers(requestHeaders);
  headers.set('Accept', 'application/json, application/problem+json');
  const body = json === undefined ? undefined : JSON.stringify(json);
  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (signal?.aborted) return { kind: 'network-error' };

  // fetch에는 이 컨트롤러의 signal만 넘긴다.
  // 호출자 취소와 제한 시간 초과가 모두 이 컨트롤러를 abort
  const controller = new AbortController();
  const abort = () => controller.abort();
  // 본문 읽기가 abort를 무시해도 멈추지 않도록, abort되면 바로 끝나는 promise와 경쟁시킨다.
  const stopped = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () =>
      reject(new Error('Request aborted.')),
    );
  });
  signal?.addEventListener('abort', abort);
  const timer = setTimeout(abort, timeoutMs);

  async function receive(): Promise<Received | { kind: 'text'; text: string }> {
    const response = await fetch(url, {
      ...options,
      headers,
      body,
      signal: controller.signal,
    });
    if (!response.ok)
      return { kind: 'http-error', error: await parseProblemDetail(response) };
    if (response.status === 204 || response.status === 205) {
      return { kind: 'empty' };
    }
    return { kind: 'text', text: await response.text() };
  }

  let received: Awaited<ReturnType<typeof receive>>;
  try {
    received = await Promise.race([receive(), stopped]);
  } catch {
    return { kind: 'network-error' };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }

  if (received.kind !== 'text') return received;
  if (received.text === '') return { kind: 'empty' };

  try {
    const data: unknown = JSON.parse(received.text);
    return { kind: 'success', data };
  } catch {
    return { kind: 'invalid-json' };
  }
}
