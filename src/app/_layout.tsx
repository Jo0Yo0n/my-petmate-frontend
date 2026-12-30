import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { RestoreGate } from '@/features/auth/components/RestoreGate';
import { SessionEndedDialog } from '@/features/auth/components/SessionEndedDialog';
import { useAppStateFocus } from '@/hooks/useAppStateFocus';
import { createQueryClient } from '@/lib/queryClient';
import { colors } from '@/lib/theme';
import {
  SessionProvider,
  selectIsAuthenticated,
  selectSessionNotice,
  useSession,
} from '@/session/SessionProvider';
import { SpinnerProvider } from '@/components/Spinner';
import { ToastProvider } from '@/components/Toast';

function AppStack() {
  const isAuthenticated = useSession(selectIsAuthenticated);
  const isEnded = useSession(selectSessionNotice) === 'relogin';
  // 다시 로그인 안내를 읽는 동안에는 보던 자리에 머문다.
  const isInside = isAuthenticated || isEnded;
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: styles.blank }}
      // 끝난 세션의 정보와 열려 있던 창을 화면에 남기지 않는다.
      screenLayout={({ children }) =>
        isEnded ? <View style={styles.blank} /> : children
      }
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="legal/[doc]" />
      <Stack.Protected guard={!isInside}>
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
      </Stack.Protected>
      <Stack.Protected guard={isInside}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile-edit" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  // 마운트마다 새로 만든다. 모듈 전역이면 테스트 사이에 캐시가 섞인다.
  const [queryClient] = useState(() => createQueryClient());
  useAppStateFocus();
  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <SpinnerProvider>
            <ToastProvider>
              <StatusBar style="dark" />
              <RestoreGate>
                <AppStack />
                <SessionEndedDialog />
              </RestoreGate>
            </ToastProvider>
          </SpinnerProvider>
        </SessionProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  blank: { flex: 1, backgroundColor: colors.background },
});
