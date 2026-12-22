import { Redirect } from 'expo-router';
import { useSessionStore } from '@/session/SessionProvider';

export default function Index() {
  const isAuthenticated = useSessionStore((s) => s.tokens !== null);
  return <Redirect href={isAuthenticated ? '/profile' : '/login'} />;
}
