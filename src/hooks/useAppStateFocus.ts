import { focusManager } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

/**
 * 앱이 다시 앞으로 오면 TanStack Query에 알린다. 오래된 조회를 다시 한다.
 * React Native에는 브라우저의 창 포커스 이벤트가 없어서 AppState로 대신한다.
 */
export function useAppStateFocus() {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      focusManager.setFocused(status === 'active');
    });
    return () => subscription.remove();
  }, []);
}
