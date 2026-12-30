import { Redirect } from 'expo-router';
import { selectIsAuthenticated, useSession } from '@/session/SessionProvider';

export default function Index() {
  const isAuthenticated = useSession(selectIsAuthenticated);
  return <Redirect href={isAuthenticated ? '/recommend' : '/login'} />;
}
