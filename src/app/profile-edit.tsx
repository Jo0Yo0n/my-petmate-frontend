import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatePanel } from '@/components/StatePanel';
import { TitleHeader } from '@/components/TitleHeader';
import { GuardianBones } from '@/features/guardian/components/GuardianBones';
import { ProfileEditForm } from '@/features/guardian/components/ProfileEditForm';
import { useGuardianQuery } from '@/features/guardian/useGuardianQuery';
import { colors, space } from '@/lib/theme';
import { selectIsAuthenticated, useSession } from '@/session/SessionProvider';

export default function ProfileEditScreen() {
  const isAuthenticated = useSession(selectIsAuthenticated);
  const { data: guardian, isError, isFetching, refetch } = useGuardianQuery();
  const { find } = useLocalSearchParams<{ find?: string }>();

  if (!isAuthenticated) return <Redirect href="/login" />;
  if (guardian)
    return (
      <ProfileEditForm guardian={guardian} startSearching={find === 'on'} />
    );
  return (
    <SafeAreaView style={styles.screen}>
      <TitleHeader title="내 정보 수정" onBack={() => router.back()} />
      <View style={styles.content}>
        {isError && !isFetching ? (
          <StatePanel
            picture="lost"
            title="불러오지 못했어요"
            text="잠시 뒤에 다시 시도해 주세요."
            action={{ label: '다시 시도', onPress: () => void refetch() }}
          />
        ) : (
          <GuardianBones />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, paddingHorizontal: space.l },
});
