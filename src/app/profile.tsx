import { Redirect, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ErrorCard } from '@/components/ErrorCard';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Spinner } from '@/components/Spinner';
import { useLogout } from '@/features/auth/useLogout';
import { GuardianDetails } from '@/features/guardian/components/GuardianDetails';
import { useGuardianQuery } from '@/features/guardian/useGuardianQuery';
import { useWithdraw } from '@/features/guardian/useWithdraw';
import { selectIsAuthenticated, useSession } from '@/session/SessionProvider';

export default function ProfileScreen() {
  const isAuthenticated = useSession(selectIsAuthenticated);
  const { data: guardian, isError, isFetching, refetch } = useGuardianQuery();
  const { confirmLogout, isLoggingOut } = useLogout();
  const { confirmWithdraw, isWithdrawing } = useWithdraw();
  const busy = isLoggingOut || isWithdrawing;

  if (!isAuthenticated) return <Redirect href="/login" />;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          내 정보
        </Text>
        {/* 캐시가 있으면 정보와 함께 오류를 보여 준다. 다시 시도하는 동안에는 숨긴다. */}
        {isError && !isFetching && (
          <ErrorCard
            message="내 정보를 불러오지 못했어요."
            onRetry={() => void refetch()}
          />
        )}
        {guardian && <GuardianDetails guardian={guardian} />}
        {guardian && (
          <PrimaryButton
            label="내 정보 수정"
            onPress={() => router.push('/profile-edit')}
          />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="로그아웃"
          onPress={confirmLogout}
          disabled={busy}
          style={({ pressed }) => [
            styles.logout,
            pressed && styles.logoutPressed,
          ]}
        >
          <Text style={styles.logoutText}>로그아웃</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="탈퇴"
          onPress={confirmWithdraw}
          disabled={busy}
          style={({ pressed }) => [
            styles.logout,
            pressed && styles.logoutPressed,
          ]}
        >
          <Text style={styles.withdrawText}>탈퇴</Text>
        </Pressable>
      </ScrollView>
      {isLoggingOut ? (
        <Spinner label="로그아웃 중이에요" />
      ) : isWithdrawing ? (
        <Spinner label="탈퇴 처리 중이에요" />
      ) : !guardian && isFetching ? (
        <Spinner label="내 정보를 불러오는 중이에요" />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF8F2' },
  content: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 16,
  },
  title: { fontSize: 30, fontWeight: '800', color: '#332E24' },
  logout: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 14,
  },
  logoutPressed: { backgroundColor: '#F7EDD0' },
  withdrawText: { color: '#A3412D', fontSize: 15, fontWeight: '600' },
  logoutText: { color: '#6C6457', fontSize: 15, fontWeight: '600' },
});
