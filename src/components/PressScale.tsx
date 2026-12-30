import { useState, type ReactNode } from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { motion } from '@/lib/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  /** 누르는 동안의 모양 */
  pressedStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/** 누르는 즉시 97%로 줄어드는 누를 수 있는 면. 동작 줄이기를 켜면 색만 바뀐다. */
export function PressScale({
  style,
  pressedStyle,
  onPressIn,
  onPressOut,
  ...props
}: PressScaleProps) {
  const [pressed, setPressed] = useState(false);
  const reducedMotion = useReducedMotion();
  const shrunk = pressed && !props.disabled && !reducedMotion;
  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={[
        style,
        pressed && !props.disabled && pressedStyle,
        {
          transform: [{ scale: shrunk ? motion.pressScale : 1 }],
          transitionProperty: ['transform', 'backgroundColor'],
          transitionDuration: motion.press,
          transitionTimingFunction: 'ease-out',
        },
      ]}
    />
  );
}
