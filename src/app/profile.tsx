import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLogout } from '@/features/auth/useLogout';
import { useSession } from '@/session/SessionProvider';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Spinner } from '@/components/Spinner';
import { GuardianDetails } from '@/features/guardian/components/GuardianDetails';

export default function ProfileScreen() {
  const { guardian, loadGuardian, withdraw } = useSession();
  const { submit: logout, isPending: isLoggingOut } = useLogout();
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>(
    'loading',
  );
  const [attempt, setAttempt] = useState(0);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const withdrawPending = useRef(false);
  const isAuthenticated = guardian !== null;

  useEffect(() => {
    if (!isAuthenticated) return;
    const request = new AbortController();
    loadGuardian(request.signal)
      .then((loaded) => {
        if (request.signal.aborted) return;
        setStatus(loaded ? 'ready' : 'error');
      })
      .catch(() => {
        if (!request.signal.aborted) setStatus('error');
      });
    return () => request.abort();
  }, [attempt, isAuthenticated, loadGuardian]);

  if (!guardian) return <Redirect href="/login" />;

  function runLogout() {
    const failed = () =>
      Alert.alert(
        '로그아웃 실패',
        '로그아웃하지 못했어요. 다시 시도해 주세요.',
        [
          { text: '취소', style: 'cancel' },
          { text: '다시 시도', onPress: runLogout },
        ],
      );
    // 로그아웃되면 보호 경로에서 벗어나 로그인 화면으로 간다. 실패만 알린다.
    logout(undefined, {
      onSuccess: (loggedOut) => {
        if (!loggedOut) failed();
      },
      onError: failed,
    });
  }

  async function runWithdraw() {
    if (withdrawPending.current) return;
    withdrawPending.current = true;
    setIsWithdrawing(true);
    const outcome = await withdraw().catch(() => 'unclear' as const);
    withdrawPending.current = false;
    setIsWithdrawing(false);
    // done은 로그인 화면이, session-ended는 로그인 화면의 안내가 이어받는다.
    if (outcome === 'unclear') {
      Alert.alert(
        '탈퇴 결과를 확인하지 못했어요',
        '탈퇴가 처리됐는지 알 수 없어요. 다시 시도해 주세요.',
        [
          { text: '닫기', style: 'cancel' },
          { text: '다시 시도', onPress: runWithdraw },
        ],
      );
    } else if (outcome === 'cleanup-failed') {
      Alert.alert(
        '기기 정리 실패',
        '탈퇴는 끝났지만 이 기기의 로그인 정보를 지우지 못했어요. 다시 시도해 주세요.',
        [{ text: '다시 시도', onPress: runWithdraw }],
      );
    }
  }

  function confirmWithdraw() {
    Alert.alert(
      '탈퇴',
      '탈퇴하면 계정을 복구할 수 없고 더 이상 이 계정으로 접근할 수 없어요. 탈퇴할까요?',
      [
        { text: '취소', style: 'cancel' },
        { text: '탈퇴', style: 'destructive', onPress: runWithdraw },
      ],
    );
  }

  function confirmLogout() {
    Alert.alert('로그아웃', '현재 기기에서 로그아웃할까요?', [
      { text: '취소', style: 'cancel' },
      { text: '로그아웃', style: 'destructive', onPress: runLogout },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          내 정보
        </Text>
        {status === 'error' && (
          <View style={styles.card}>
            <Text accessibilityRole="alert" style={styles.value}>
              내 정보를 불러오지 못했어요.
            </Text>
            <PrimaryButton
              label="다시 시도"
              onPress={() => {
                setStatus('loading');
                setAttempt((current) => current + 1);
              }}
            />
          </View>
        )}
        {status === 'ready' && <GuardianDetails guardian={guardian} />}
        {status === 'ready' && (
          <PrimaryButton
            label="내 정보 수정"
            onPress={() => router.push('/profile-edit')}
          />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="로그아웃"
          onPress={confirmLogout}
          disabled={isLoggingOut || isWithdrawing}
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
          disabled={isLoggingOut || isWithdrawing}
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
      ) : status === 'loading' ? (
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
  card: {
    backgroundColor: '#FFFEFB',
    borderWidth: 1,
    borderColor: '#E9E0CD',
    borderRadius: 24,
    padding: 20,
    gap: 8,
  },
  logout: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 14,
  },
  logoutPressed: { backgroundColor: '#F7EDD0' },
  withdrawText: { color: '#A3412D', fontSize: 15, fontWeight: '600' },
  logoutText: { color: '#6C6457', fontSize: 15, fontWeight: '600' },
  value: { color: '#332E24', fontSize: 15 },
});
