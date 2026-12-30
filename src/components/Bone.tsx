import { useEffect, useState, type ReactNode } from 'react';
import {
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { colors, radius as radii } from '@/lib/theme';

const APPEAR_MS = 300;

/** 내용이 들어올 자리에 같은 크기로 두는 빈 면. BoneGroup 안에서 쓴다. */
export function Bone({
  width,
  height,
  radius = radii.small,
}: {
  width: DimensionValue;
  height: number;
  radius?: number;
}) {
  const reducedMotion = useReducedMotion();
  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          borderCurve: 'continuous',
          backgroundColor: colors.placeholder,
        },
        !reducedMotion && {
          animationName: { from: { opacity: 1 }, to: { opacity: 0.5 } },
          animationDuration: '1.1s',
          animationTimingFunction: 'ease-in-out',
          animationIterationCount: 'infinite',
          animationDirection: 'alternate',
        },
      ]}
    />
  );
}

/** 빈 면 묶음. 금방 끝나면 보여 주지 않고, 전체를 "불러오는 중"으로 한 번만 읽는다. */
export function BoneGroup({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), APPEAR_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!shown) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="불러오는 중"
      style={style}
    >
      {children}
    </View>
  );
}
