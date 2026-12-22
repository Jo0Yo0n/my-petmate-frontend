/**
 * 쿼리 함수가 실패를 던질 때 쓰는 오류. 재시도 판단에 필요한 정보만 담는다.
 * 응답 본문·토큰은 담지 않는다.
 */
export class RequestError extends Error {
  constructor(
    readonly kind:
      | 'network-error'
      | 'http-error'
      | 'invalid-json'
      | 'invalid-response'
      | 'session-ended',
    readonly status?: number,
    // 토큰 갱신 실패에서 온 오류. 같은 refresh 토큰을 다시 보내지 않도록 재시도하지 않는다.
    readonly refreshFailed = false,
  ) {
    super(`Request failed: ${kind}${status ? ` ${status}` : ''}`);
    this.name = 'RequestError';
  }
}
