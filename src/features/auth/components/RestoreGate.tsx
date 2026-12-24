import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Spinner } from '@/components/Spinner';
import {
  selectRestoreFailure,
  useRestoreActions,
  useSession,
  type RestoreFailure,
} from '@/session/SessionProvider';

const failureMessages: Record<RestoreFailure, string> = {
  storage:
    '기기에 저장된 로그인 정보를 확인하지 못했어요. 다시 시도하거나 다시 로그인해 주세요.',
  server: '서버와 통신하지 못했어요. 잠시 후 다시 시도해 주세요.',
  guardian: '내 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.',
};

// 시작 복원이 끝나기 전에는 children(라우터·로그인·보호 화면)을 마운트하지 않는다.
export function RestoreGate({ children }: { children: ReactNode }) {
  const restoreStatus = useSession((s) => s.restore.status);
  const restoreFailure = useSession(selectRestoreFailure);
  const { retryRestore, skipRestore } = useRestoreActions();

  if (restoreStatus === 'restoring') {
    return (
      <View style={styles.screen}>
        <Spinner label="로그인 상태를 확인하는 중이에요" />
      </View>
    );
  }

  if (restoreStatus === 'retryNeeded') {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.content}>
          <Text accessibilityRole="header" style={styles.title}>
            로그인 상태를 확인하지 못했어요
          </Text>
          <View style={styles.card}>
            <Text accessibilityRole="alert" style={styles.message}>
              {failureMessages[restoreFailure ?? 'server']}
            </Text>
            <PrimaryButton
              label="다시 시도"
              onPress={() => void retryRestore()}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="로그인 화면으로"
            onPress={skipRestore}
            style={({ pressed }) => [
              styles.secondary,
              pressed && styles.secondaryPressed,
            ]}
          >
            <Text style={styles.secondaryText}>로그인 화면으로</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return children;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF8F2' },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
    gap: 16,
  },
  title: {
    color: '#332E24',
    fontSize: 21,
    fontWeight: '700',
    lineHeight: 27,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#FFFEFB',
    borderWidth: 1,
    borderColor: '#E9E0CD',
    borderRadius: 24,
    padding: 20,
    gap: 16,
  },
  message: { color: '#332E24', fontSize: 15, lineHeight: 24 },
  secondary: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 14,
  },
  secondaryPressed: { backgroundColor: '#F7EDD0' },
  secondaryText: { color: '#6C6457', fontSize: 15, fontWeight: '600' },
});
