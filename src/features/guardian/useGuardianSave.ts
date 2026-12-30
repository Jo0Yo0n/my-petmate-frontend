import { useQueryClient } from '@tanstack/react-query';
import { guardianKeys } from '@/api/guardians';
import { useSubmitMutation } from '@/hooks/useSubmitMutation';
import { useAuthSession } from '@/session/SessionProvider';
import type { GuardianUpdateRequest } from './editForm';
import { saveGuardian } from './saveGuardian';

/** 내 정보 저장. 저장 결과를 확인하지 못했으면 내 정보를 다시 받는다. 화면을 떠나도 실행된다. */
export function useGuardianSave() {
  const auth = useAuthSession();
  const queryClient = useQueryClient();

  function reload(generation: number) {
    return queryClient.invalidateQueries({
      queryKey: guardianKeys.me(generation),
    });
  }

  return useSubmitMutation({
    mutationFn: (request: GuardianUpdateRequest) =>
      saveGuardian(auth, queryClient, request),
    onSuccess: (result) => {
      // 충돌이면 화면이 재조회 결과로 안내하도록 끝날 때까지 기다린다.
      if (result.kind === 'conflict') return reload(result.generation);
      // 갱신 실패면 서버가 원 요청을 401로 거절했으므로 저장되지 않았다.
      // 다시 조회하면 같은 refresh를 또 보내게 되므로 조회하지 않는다.
      if (result.kind === 'failed' && !result.refreshFailed)
        void reload(result.generation);
    },
    onError: () => void reload(auth.store.getState().generation),
  });
}
