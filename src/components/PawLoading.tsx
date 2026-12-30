import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { colors, space } from '@/lib/theme';
import { DesignIcon } from './DesignIcon';

const step = {
  '0%': { opacity: 0.25 },
  '25%': { opacity: 1 },
  '70%': { opacity: 0.25 },
  '100%': { opacity: 0.25 },
};

/** 차례로 진해지는 발바닥 세 개. 무엇을 하는지는 감싸는 쪽에서 읽어 준다. */
export function PawLoading({ size = 18 }: { size?: number }) {
  const reducedMotion = useReducedMotion();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.row}
    >
      {[0, 1, 2].map((index) => (
        <Animated.View
          key={index}
          style={[
            index % 2 ? styles.right : styles.left,
            !reducedMotion && {
              animationName: step,
              animationDuration: '1.2s',
              animationDelay: index * 200,
              animationIterationCount: 'infinite',
            },
          ]}
        >
          <DesignIcon name="paw-print" size={size} color={colors.icon} />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.s },
  left: { transform: [{ rotate: '-14deg' }] },
  right: { transform: [{ rotate: '14deg' }] },
});
