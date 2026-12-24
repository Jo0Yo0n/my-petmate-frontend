import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { ErrorCard } from '@/components/ErrorCard';
import { Spinner } from '@/components/Spinner';
import { ProfileEditForm } from '@/features/guardian/components/ProfileEditForm';
import { useGuardianQuery } from '@/features/guardian/useGuardianQuery';
import { selectIsAuthenticated, useSession } from '@/session/SessionProvider';

export default function ProfileEditScreen() {
  const isAuthenticated = useSession(selectIsAuthenticated);
  const { data: guardian, isError, isFetching, refetch } = useGuardianQuery();

  if (!isAuthenticated) return <Redirect href="/login" />;
  if (guardian) return <ProfileEditForm guardian={guardian} />;
  return (
    <View style={styles.screen}>
      {isError && !isFetching ? (
        <ErrorCard
          message="내 정보를 불러오지 못했어요."
          onRetry={() => void refetch()}
        />
      ) : (
        <Spinner label="내 정보를 불러오는 중이에요" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24, backgroundColor: '#FAF8F2' },
});
