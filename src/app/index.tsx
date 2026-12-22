import { Redirect } from 'expo-router';
import { useSession } from '@/session/SessionProvider';

export default function Index() {
  const { guardian } = useSession();
  return <Redirect href={guardian ? '/profile' : '/login'} />;
}
