import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { RestoreGate } from '@/features/auth/components/RestoreGate';
import { SessionProvider, useSession } from '@/session/SessionProvider';
import { SpinnerProvider } from '@/components/Spinner';

function AppStack() {
  const { guardian } = useSession();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={!guardian}>
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
      </Stack.Protected>
      <Stack.Protected guard={!!guardian}>
        <Stack.Screen name="profile" />
        <Stack.Screen name="profile-edit" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <SpinnerProvider>
        <StatusBar style="dark" />
        <RestoreGate>
          <AppStack />
        </RestoreGate>
      </SpinnerProvider>
    </SessionProvider>
  );
}
