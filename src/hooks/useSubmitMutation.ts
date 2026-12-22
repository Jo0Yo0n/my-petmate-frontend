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
 */
export function useSubmitMutation<TData, TVariables = void>(
  options: UseMutationOptions<TData, Error, TVariables>,
) {
  const running = useRef(false);
  const mutation = useMutation({
    ...options,
    onSettled: (...args) => {
      running.current = false;
      return options.onSettled?.(...args);
    },
  });

  function submit(
    variables: TVariables,
    callbacks?: MutateOptions<TData, Error, TVariables>,
  ) {
    if (running.current) return;
    running.current = true;
    mutation.mutate(variables, callbacks);
  }

  return { submit, isPending: mutation.isPending };
}
