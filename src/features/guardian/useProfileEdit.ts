import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { guardianKeys, type Guardian } from '@/api/guardians';
import type { components } from '@/api/openapi';
import { reasonsOf, toFormErrors } from '@/domain/guardian/fieldErrors';
import {
  hasErrors,
  validateProfile,
  type ProfileErrors,
} from '@/domain/guardian/validation';
import { useSubmitMutation } from '@/hooks/useSubmitMutation';
import {
  selectIsAuthenticated,
  useAuthSession,
} from '@/session/SessionProvider';
import {
  buildUpdateRequest,
  formFromGuardian,
  type EditForm,
} from './editForm';
import { saveGuardian, type SaveResult } from './saveGuardian';

type GuardianUpdateRequest = components['schemas']['GuardianUpdateRequest'];

const SAVE_FAILED = '잠시 후 다시 시도해 주세요.';

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/profile');
}

/**
 * 내 정보 수정 폼의 입력·검사·저장을 맡는다.
 * 처음 값은 서버의 /me 값이다. 이후 편집은 로컬 상태이며 저장 전에는 서버에 보내지 않는다.
 * 백그라운드 재조회가 입력 중인 값을 덮지 않도록 폼은 처음 한 번만 guardian에서 만든다.
 */
export function useProfileEdit(guardian: Guardian) {
  const auth = useAuthSession();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<EditForm>(() => formFromGuardian(guardian));
  const [errors, setErrors] = useState<ProfileErrors>({});
  // 재조회로 바뀔 수 있다. 성별 충돌 뒤 서버 값을 다시 받으면 여기에 보인다.
  const savedGender = guardian.gender;

  const { submit: save, isPending } = useSubmitMutation({
    mutationFn: (request: GuardianUpdateRequest) => saveGuardian(auth, request),
    // 저장 결과를 확인하지 못했으면 내 정보를 다시 받는다. 화면을 떠나도 실행된다.
    onSuccess: (result) => {
      if (result.kind === 'conflict') {
        // 화면이 재조회 결과로 안내하도록 끝날 때까지 기다린다.
        return invalidate(result.generation, 'active');
      }
      if (result.kind === 'failed') {
        // 갱신 실패면 같은 refresh를 다시 보내지 않게 표시만 하고 조회는 하지 않는다.
        void invalidate(
          result.generation,
          result.refreshFailed ? 'none' : 'active',
        );
      }
    },
    onError: () => {
      void invalidate(auth.store.getState().generation, 'active');
    },
  });

  function invalidate(generation: number, refetchType: 'active' | 'none') {
    return queryClient.invalidateQueries({
      queryKey: guardianKeys.me(generation),
      refetchType,
    });
  }

  function update(patch: Partial<EditForm>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function respond(result: SaveResult) {
    switch (result.kind) {
      case 'saved':
        return leave();
      case 'rejected':
        setErrors(toFormErrors(result.fieldErrors));
        return Alert.alert('저장하지 못했어요', reasonsOf(result.fieldErrors));
      case 'conflict':
        return announceConflict(result.generation);
      case 'failed':
        return Alert.alert('저장하지 못했어요', SAVE_FAILED);
      // 'session-ended'는 로그인 화면이 안내한다.
    }
  }

  // 다른 곳에서 성별이 먼저 저장됐다. 서버 값을 다시 받고 자동으로 덮어쓰지 않는다.
  function announceConflict(generation: number) {
    update({ chosenGender: undefined });
    // 세션이 끝났으면 로그인 화면이 안내하므로 겹쳐 알리지 않는다.
    if (!selectIsAuthenticated(auth.store.getState())) return;
    const reloaded =
      queryClient.getQueryState(guardianKeys.me(generation))?.status ===
      'success';
    Alert.alert(
      '성별이 이미 저장되어 있어요',
      reloaded
        ? '저장된 성별을 불러올게요. 확인하고 다시 저장해 주세요.'
        : '저장된 성별을 불러오지 못했어요. 내 정보에서 확인해 주세요.',
    );
  }

  function submit() {
    const next = validateProfile({
      ...form,
      gender: savedGender ?? form.chosenGender,
    });
    setErrors(next);
    const request = buildUpdateRequest(form, guardian);
    if (hasErrors(next) || !request) return;
    save(request, {
      onSuccess: respond,
      onError: () => Alert.alert('저장하지 못했어요', SAVE_FAILED),
    });
  }

  return {
    form,
    update,
    errors,
    savedGender,
    submit,
    leave,
    isSubmitting: isPending,
  };
}
