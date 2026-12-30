import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, size, space } from '@/lib/theme';

/** 흰 판. rows는 구분선으로 나눈 줄을 담아 위아래 여백을 줄인다. */
export function Panel({
  rows = false,
  children,
}: {
  rows?: boolean;
  children: ReactNode;
}) {
  return <View style={[styles.panel, rows && styles.rows]}>{children}</View>;
}

const styles = StyleSheet.create({
  panel: {
    padding: space.l,
    borderWidth: size.hairline,
    borderColor: colors.line,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  rows: { paddingVertical: space.xs },
});
