import {
  useMutation,
  type MutateOptions,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { useRef } from 'react';

/**
 * 제출 버튼용 useMutation. 진행 중에 다시 부르면 무시한다.
 * isPending은 다음 렌더에 바뀌므로 같은 틱의 연타를 막지 못한다. 그래서 ref로 한 번 더 막는다.
 * 최종 보장은 서버의 유일성·트랜잭션이다.
 *
 * 요청 값(비밀번호 등)을 mutation 상태에 남기지 않는다.
 * 화면 콜백이 끝나면 reset()으로 지우고, 화면이 사라졌으면 gcTime 0으로 바로 지운다.
 */
export function useSubmitMutation<TData, TVariables = void>(
  options: UseMutationOptions<TData, Error, TVariables>,
) {
  const running = useRef(false);
  const mutation = useMutation({ ...options, gcTime: 0 });

  function submit(
    variables: TVariables,
    callbacks: MutateOptions<TData, Error, TVariables> = {},
  ) {
    if (running.current) return;
    running.current = true;
    mutation.mutate(variables, {
      ...callbacks,
      // 화면 콜백(알림 등)이 끝난 뒤 다음 제출을 받는다. 화면이 사라지면 이 콜백은 불리지 않지만
      // 그때는 ref도 함께 사라진다.
      onSettled: (...args) => {
        try {
          callbacks.onSettled?.(...args);
        } finally {
          running.current = false;
          mutation.reset();
        }
      },
    });
  }

  return { submit, isPending: mutation.isPending };
}
