import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@/lib/theme';
import { StatePanel } from './StatePanel';

/** 아직 만들지 않은 탭. 서버를 부르지 않고 빈 결과처럼 쓰지 않는다. */
export function ComingSoon() {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <StatePanel picture="awake" title="준비하고 있어요" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
});
