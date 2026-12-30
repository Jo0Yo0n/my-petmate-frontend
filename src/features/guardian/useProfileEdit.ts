import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard } from 'react-native';
import { guardianKeys, type Guardian } from '@/api/guardians';
import { useToast } from '@/components/Toast';
import { errorsAfter } from '@/domain/guardian/formErrors';
import { toFormErrors } from '@/domain/guardian/fieldErrors';
import {
  hasErrors,
  validateProfile,
  type ProfileErrors,
} from '@/domain/guardian/validation';
import {
  selectIsAuthenticated,
  useAuthSession,
} from '@/session/SessionProvider';
import {
  buildUpdateRequest,
  formFromGuardian,
  type EditForm,
} from './editForm';
import type { SaveResult } from './saveGuardian';
import { useGuardianSave } from './useGuardianSave';

/** 수정 화면 안에서 여는 화면. 저장하지 않은 폼을 라우트로 넘기지 않으려고 상태로 둔다. */
export type EditPart = 'form' | 'regions' | 'slots';

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/profile');
}

/**
 * 내 정보 수정 폼의 입력·검사·저장을 맡는다.
 * 처음 값은 서버의 /me 값이다. 이후 편집은 로컬 상태이며 저장 전에는 서버에 보내지 않는다.
 * 백그라운드 재조회가 입력 중인 값을 덮지 않도록 폼은 처음 한 번만 guardian에서 만든다.
 * startSearching이면 찾기를 켜려고 온 것이라 저장할 때 찾기 상태도 함께 바꾼다.
 */
export function useProfileEdit(guardian: Guardian, startSearching: boolean) {
  const auth = useAuthSession();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [initial] = useState<EditForm>(() => {
    const form = formFromGuardian(guardian);
    return startSearching ? { ...form, discoveryStatus: 'searching' } : form;
  });
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [attempt, setAttempt] = useState(0);
  const [part, setPart] = useState<EditPart>('form');
  const [isLeaving, setIsLeaving] = useState(false);
  // 창이 서서히 사라지는 동안 글이 비지 않도록 글과 열림을 따로 둔다.
  const [conflict, setConflict] = useState({ visible: false, text: '' });
  // 재조회로 바뀔 수 있다. 성별 충돌 뒤 서버 값을 다시 받으면 여기에 보인다.
  const savedGender = guardian.gender;
  const isDirty = JSON.stringify(form) !== JSON.stringify(initial);
  const { submit: save, isPending } = useGuardianSave();

  function update(patch: Partial<EditForm>) {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => errorsAfter(current, patch, form.activity));
  }

  function showErrors(found: ProfileErrors) {
    setErrors(found);
    if (hasErrors(found)) setAttempt((count) => count + 1);
  }

  function fail() {
    toast.show({ kind: 'failed', text: '저장하지 못했어요' });
  }

  function respond(result: SaveResult) {
    switch (result.kind) {
      case 'saved':
        leave();
        return toast.show({ kind: 'done', text: '저장했어요' });
      case 'rejected': {
        const found = toFormErrors(result.fieldErrors);
        showErrors(found);
        // 이 화면에 없는 칸이면 칸 아래에 알릴 수 없다.
        return hasErrors(found) ? undefined : fail();
      }
      case 'conflict':
        return announceConflict(result.generation);
      case 'failed':
        return fail();
      // 'session-ended'는 다시 로그인 안내가 대신한다.
    }
  }

  // 다른 곳에서 성별이 먼저 저장됐다. 서버 값을 다시 받고 자동으로 덮어쓰지 않는다.
  function announceConflict(generation: number) {
    update({ chosenGender: undefined });
    // 세션이 끝났으면 다시 로그인 안내와 겹쳐 알리지 않는다.
    if (!selectIsAuthenticated(auth.store.getState())) return;
    const reloaded =
      queryClient.getQueryState(guardianKeys.me(generation))?.status ===
      'success';
    setConflict({
      visible: true,
      text: reloaded
        ? '저장된 성별을 불러왔어요. 확인하고 다시 저장해 주세요.'
        : '저장된 성별을 불러오지 못했어요. 내 정보에서 확인해 주세요.',
    });
  }

  function submit() {
    const found = validateProfile({
      ...form,
      gender: savedGender ?? form.chosenGender,
    });
    showErrors(found);
    const request = buildUpdateRequest(form, guardian);
    if (hasErrors(found) || !request) return;
    Keyboard.dismiss();
    save(request, { onSuccess: respond, onError: fail });
  }

  /** 왼쪽 위 뒤로와 취소. 고친 내용이 있을 때만 묻는다. */
  function back() {
    if (isPending) return;
    if (part !== 'form') return setPart('form');
    if (isDirty) return setIsLeaving(true);
    leave();
  }

  return {
    form,
    update,
    errors,
    attempt,
    savedGender,
    part,
    openPart: (next: EditPart) => {
      Keyboard.dismiss();
      setPart(next);
    },
    submit,
    back,
    // 고친 내용이 있거나 안쪽 화면이 열려 있으면 옆으로 밀어 나갈 수 없다.
    canSwipeBack: part === 'form' && !isDirty && !isPending,
    isSubmitting: isPending,
    leaveDialog: {
      visible: isLeaving,
      onCancel: () => setIsLeaving(false),
      onConfirm: () => {
        setIsLeaving(false);
        leave();
      },
    },
    conflictDialog: {
      ...conflict,
      onPress: () => setConflict({ ...conflict, visible: false }),
    },
  };
}
