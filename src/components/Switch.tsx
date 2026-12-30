import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { quick } from '@/lib/motion';
import { colors, motion, size, space, type, weight } from '@/lib/theme';
import { DesignIcon } from './DesignIcon';

const WIDTH = 64;
const HEIGHT = 38;
const KNOB = 30;
const EDGE = (HEIGHT - KNOB) / 2;
const TRAVEL = WIDTH - KNOB - EDGE * 2;

/** 켜고 끄는 한 줄. 줄 전체를 누를 수 있다. */
export function Switch({
  label,
  description,
  on,
  onPress,
}: {
  label: string;
  description: string;
  on: boolean;
  onPress: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const position = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    const target = on ? 1 : 0;
    position.set(reducedMotion ? target : withSpring(target, quick));
  }, [on, reducedMotion, position]);
  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: position.get() * TRAVEL }],
  }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={styles.row}
    >
      <View style={styles.copy}>
        <Text style={styles.label}>{label}</Text>
        <Text lineBreakStrategyIOS="hangul-word" style={styles.description}>
          {description}
        </Text>
      </View>
      <Animated.View
        style={[
          styles.track,
          {
            backgroundColor: on ? colors.action : colors.muted,
            transitionProperty: 'backgroundColor',
            transitionDuration: motion.fade,
          },
        ]}
      >
        <Animated.View style={[styles.knob, knob]}>
          {on ? <DesignIcon name="paw-print" size={18} /> : null}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
  },
  copy: { flex: 1 },
  label: { ...type.body, fontWeight: weight.bold, color: colors.text },
  description: { ...type.label, color: colors.textSub },
  track: {
    width: WIDTH,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    padding: EDGE,
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
});
