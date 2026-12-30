import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { colors, radius, size, space, type } from '@/lib/theme';
import { TextButton } from './TextButton';

const MESSAGE = '연결이 끊겼어요.';

/** 보던 내용은 남기고 그 위에 놓는 띠. 다시 연결되면 알리지 않고 사라진다. */
export function RetryBanner({ onRetry }: { onRetry: () => void }) {
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(MESSAGE);
  }, []);
  return (
    <View style={styles.banner}>
      <Text style={styles.text}>{MESSAGE}</Text>
      <TextButton label="다시 시도" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.m,
    paddingHorizontal: space.l,
    borderRadius: radius.inner,
    borderCurve: 'continuous',
    backgroundColor: colors.fill,
  },
  text: { ...type.label, flexShrink: 1, color: colors.text },
});
