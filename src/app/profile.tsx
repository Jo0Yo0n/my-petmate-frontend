import { Redirect, router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ConfirmDialog } from '@/components/Dialog';
import { LinkRow } from '@/components/LinkRow';
import { Panel } from '@/components/Panel';
import { RetryBanner } from '@/components/RetryBanner';
import { StatePanel } from '@/components/StatePanel';
import { TextButton } from '@/components/TextButton';
import { useLogout } from '@/features/auth/useLogout';
import { GuardianBones } from '@/features/guardian/components/GuardianBones';
import { GuardianDetails } from '@/features/guardian/components/GuardianDetails';
import { useGuardianQuery } from '@/features/guardian/useGuardianQuery';
import { useWithdraw } from '@/features/guardian/useWithdraw';
import { colors, size, space, type } from '@/lib/theme';
import { selectIsAuthenticated, useSession } from '@/session/SessionProvider';

export default function ProfileScreen() {
  const isAuthenticated = useSession(selectIsAuthenticated);
  const { data: guardian, isError, isFetching, refetch } = useGuardianQuery();
  const logout = useLogout();
  const withdraw = useWithdraw();
  // 다시 시도하는 동안에는 실패를 숨긴다.
  const isFailed = isError && !isFetching;
  const retry = () => void refetch();

  if (!isAuthenticated) return <Redirect href="/login" />;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          내 정보
        </Text>
        {guardian ? (
          <TextButton
            label="수정"
            large
            onPress={() => router.push('/profile-edit')}
          />
        ) : null}
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {guardian && isFailed ? <RetryBanner onRetry={retry} /> : null}
        {guardian ? (
          <GuardianDetails guardian={guardian} />
        ) : isFailed ? (
          <View style={styles.failed}>
            <StatePanel
              inCard
              picture="lost"
              title="불러오지 못했어요"
              text="잠시 뒤에 다시 시도해 주세요."
              action={{ label: '다시 시도', onPress: retry }}
            />
          </View>
        ) : (
          <GuardianBones />
        )}
        <Panel rows>
          <LinkRow
            label="이용약관"
            onPress={() => router.push('/legal/terms')}
          />
          <View style={styles.line} />
          <LinkRow
            label="개인정보 처리방침"
            onPress={() => router.push('/legal/privacy')}
          />
        </Panel>
        <View style={styles.leave}>
          <TextButton label="로그아웃" tone="sub" onPress={logout.ask} />
          <TextButton label="탈퇴" tone="danger" onPress={withdraw.ask} />
        </View>
      </ScrollView>
      <ConfirmDialog
        {...logout.dialog}
        title="로그아웃할까요?"
        text="이 기기에서만 로그아웃돼요."
        confirmLabel="로그아웃"
        busyLabel="로그아웃하는 중"
        kind="dark"
      />
      <ConfirmDialog {...withdraw.dialog} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingBottom: space.m,
  },
  title: { ...type.title, color: colors.text },
  content: {
    flexGrow: 1,
    gap: space.m,
    paddingHorizontal: space.l,
    paddingBottom: space.xl,
  },
  // 받은 관심 카드처럼 화면에 남는 높이를 채운다.
  failed: { flexGrow: 1, minHeight: 457 },
  line: { height: size.hairline, backgroundColor: colors.line },
  leave: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: space.xl,
  },
});
