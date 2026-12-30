import { useEffect } from 'react';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { fade, quick } from '@/lib/motion';
import { DesignIcon } from './DesignIcon';

/** 고른 것에 찍는 발바닥. 새로 고를 때만 크게 시작해 제자리에 내려앉는다. */
export function PawStamp({
  visible,
  size = 22,
}: {
  visible: boolean;
  size?: number;
}) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(visible ? 1 : 0);
  useEffect(() => {
    if (!visible) progress.set(0);
    else
      progress.set(reducedMotion ? withTiming(1, fade) : withSpring(1, quick));
  }, [visible, reducedMotion, progress]);
  const stamp = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [
      { rotate: '-12deg' },
      { scale: reducedMotion ? 1 : 1.7 - 0.7 * progress.get() },
    ],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={stamp}
    >
      <DesignIcon name="paw-print" size={size} />
    </Animated.View>
  );
}
