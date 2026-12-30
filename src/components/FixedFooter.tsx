import { useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, space } from '@/lib/theme';
import { FadeEdge } from './FadeEdge';
import { useToastInset } from './Toast';

/** 화면 아래에 고정하는 버튼 자리. 내용은 이 위에서 흐려진다. */
export function FixedFooter({ children }: { children: ReactNode }) {
  const [height, setHeight] = useState(0);
  useToastInset(height);
  return (
    <SafeAreaView
      edges={{ bottom: 'maximum' }}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      style={styles.footer}
    >
      <FadeEdge />
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  footer: {
    paddingTop: space.m,
    paddingHorizontal: space.l,
    paddingBottom: space.m,
    backgroundColor: colors.background,
  },
});
