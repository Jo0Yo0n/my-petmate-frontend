import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DogArt } from '@/components/DogArt';
import { PawLoading } from '@/components/PawLoading';
import { StatePanel } from '@/components/StatePanel';
import { colors, space, type } from '@/lib/theme';

/** 앱을 여는 화면. failure가 있으면 같은 자리에서 다시 시도하거나 다시 로그인하게 한다. */
export function OpeningScreen({
  failure,
}: {
  failure?: { onRetry: () => void; onLogin: () => void };
}) {
  return (
    <SafeAreaView style={styles.screen}>
      {failure ? (
        <StatePanel
          picture="lost"
          title="시작하지 못했어요"
          text="인터넷 연결을 확인해 주세요."
          action={{ label: '다시 시도', onPress: failure.onRetry }}
          secondary={{ label: '다시 로그인', onPress: failure.onLogin }}
        />
      ) : (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="시작하는 중"
          style={styles.opening}
        >
          <DogArt />
          <Text style={styles.name}>My Petmate</Text>
          <PawLoading size={22} />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  opening: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  name: {
    ...type.title,
    color: colors.text,
    marginTop: space.m,
    marginBottom: space.xl,
  },
});
