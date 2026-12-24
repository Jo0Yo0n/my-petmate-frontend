import type { QueryClient } from '@tanstack/react-query';
import { guardianKeys, isGuardian } from '@/api/guardians';
import type { components } from '@/api/openapi';
import type { AuthSession } from '@/session/authSession';

type GuardianUpdateRequest = components['schemas']['GuardianUpdateRequest'];
type FieldError = components['schemas']['FieldError'];

export type SaveOutcome =
  | { kind: 'saved' }
  | { kind: 'rejected'; fieldErrors: FieldError[] }
  // 개인 요청의 성별이 이미 저장된 값과 다르다. (GENDER_CHANGE_NOT_ALLOWED)
  | { kind: 'conflict' }
  // 통신 실패·5xx·알 수 없는 400·계약과 다른 응답. 저장됐는지 알 수 없다.
  // PATCH는 전체 교체라 같은 요청을 다시 보내도 안전하다.
  | { kind: 'failed'; refreshFailed: boolean }
  | { kind: 'session-ended' };
// 요청을 시작한 세션 세대. 캐시는 이 세대의 키에만 반영한다.
export type SaveResult = SaveOutcome & { generation: number };

const nicknameTaken: FieldError = {
  field: 'nickname',
  reason: '이미 사용 중인 닉네임이에요.',
};

/**
 * PATCH /api/guardians/me. 성공하면 응답으로 내 정보 캐시를 바꾼다.
 * 그사이 세션이 바뀌었으면 캐시에 쓰지 않는다. 화면을 떠나도 끝까지 진행한다.
 */
export async function saveGuardian(
  auth: AuthSession,
  queryClient: QueryClient,
  request: GuardianUpdateRequest,
): Promise<SaveResult> {
  const generation = auth.store.getState().generation;
  const outcome = await send(auth, queryClient, request, generation);
  return { ...outcome, generation };
}

async function send(
  auth: AuthSession,
  queryClient: QueryClient,
  request: GuardianUpdateRequest,
  generation: number,
): Promise<SaveOutcome> {
  const result = await auth.request('/api/guardians/me', {
    method: 'PATCH',
    json: request,
  });
  if (result.kind === 'session-ended') return { kind: 'session-ended' };
  if (result.kind === 'success' && isGuardian(result.data)) {
    // 진행 중인 조회가 저장 전 값을 늦게 받아 덮지 않게 먼저 취소한다.
    // 취소가 이전 상태로 되돌리기를 마친 뒤에 써야 하므로 기다린다.
    await queryClient.cancelQueries({ queryKey: guardianKeys.me(generation) });
    auth.updateGuardian(generation, result.data);
    return { kind: 'saved' };
  }
  const failed: SaveOutcome = {
    kind: 'failed',
    refreshFailed: result.refreshFailed === true,
  };
  if (result.kind !== 'http-error' || result.error.kind !== 'problem') {
    return failed;
  }
  const { status, code, fieldErrors } = result.error;
  if (status === 409 && code === 'GENDER_CHANGE_NOT_ALLOWED') {
    return { kind: 'conflict' };
  }
  if (status === 409 && code === 'NICKNAME_ALREADY_EXISTS') {
    return { kind: 'rejected', fieldErrors: [nicknameTaken] };
  }
  if (status === 400 && fieldErrors?.length) {
    return { kind: 'rejected', fieldErrors };
  }
  // 세션을 끝내는 거부(401·계정 상태 403)는 auth.request가 이미 세션을 끝냈다.
  return auth.store.getState().generation === generation
    ? failed
    : { kind: 'session-ended' };
}
