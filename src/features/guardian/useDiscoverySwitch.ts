import { router } from 'expo-router';
import { useState } from 'react';
import type { Guardian } from '@/api/guardians';
import { useToast } from '@/components/Toast';
import type { DiscoveryStatus } from '@/domain/guardian/types';
import { buildUpdateRequest, formFromGuardian } from './editForm';
import { useGuardianSave } from './useGuardianSave';

/**
 * 산책 친구 찾기 스위치. 누르면 요청 중인 값을 바로 보이고, 실패하면 서버 값으로 돌아간다.
 * 켤 때 필요한 값이 비어 있으면 요청하지 않고 수정 화면을 연다.
 */
export function useDiscoverySwitch(guardian: Guardian) {
  const { submit, isPending } = useGuardianSave();
  const [wanted, setWanted] = useState<DiscoveryStatus>();
  const toast = useToast();
  const isOn = (wanted ?? guardian.discoveryStatus) === 'searching';

  function fail() {
    toast.show({ kind: 'failed', text: '바꾸지 못했어요' });
  }

  function toggle() {
    if (isPending) return;
    const next: DiscoveryStatus = isOn ? 'paused' : 'searching';
    const form = { ...formFromGuardian(guardian), discoveryStatus: next };
    const request = buildUpdateRequest(form, guardian);
    const { regions, slots } = form.activity;
    const isMissing =
      next === 'searching' && (!regions.length || !slots.length);
    if (isMissing || !request) return router.push('/profile-edit?find=on');
    setWanted(next);
    submit(request, {
      onSuccess: ({ kind }) => {
        // 세션이 끝났으면 다시 로그인 안내가 대신한다.
        if (kind !== 'saved' && kind !== 'session-ended') fail();
      },
      onError: fail,
      onSettled: () => setWanted(undefined),
    });
  }

  return { isOn, toggle };
}
