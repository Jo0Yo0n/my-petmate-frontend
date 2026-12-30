import { StyleSheet, View } from 'react-native';
import { colors, size } from '@/lib/theme';

/** 고정한 버튼이나 탭 위쪽에서 내용을 서서히 흐리게 해 더 있음을 알린다. */
export function FadeEdge({
  color = colors.background,
}: {
  color?: typeof colors.background | typeof colors.surface;
}) {
  return (
    <View
      pointerEvents="none"
      style={[
        styles.edge,
        {
          experimental_backgroundImage: `linear-gradient(to top, ${color}, ${color}00)`,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  edge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '100%',
    height: size.fade,
  },
});
