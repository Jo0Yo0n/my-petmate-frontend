import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { RestoreGate } from '@/features/auth/components/RestoreGate';
import { useAppStateFocus } from '@/hooks/useAppStateFocus';
import { createQueryClient } from '@/lib/queryClient';
import {
  SessionProvider,
  selectIsAuthenticated,
  useSession,
} from '@/session/SessionProvider';
import { SpinnerProvider } from '@/components/Spinner';
import { ToastProvider } from '@/components/Toast';

function AppStack() {
  const isAuthenticated = useSession(selectIsAuthenticated);
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="legal/[doc]" />
      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
      </Stack.Protected>
      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="profile" />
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
              </RestoreGate>
            </ToastProvider>
          </SpinnerProvider>
        </SessionProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
