import { Easing, ReduceMotion } from 'react-native-reanimated';
import { motion } from './theme';

/**
 * DESIGN.md의 response(초)를 Reanimated 스프링 값으로 바꾼다. 감쇠비는 1이라 튕기지 않는다.
 * Reanimated의 duration은 response와 뜻이 달라 쓰지 않는다.
 */
export function springOf(response: number) {
  const omega = (2 * Math.PI) / response;
  return { mass: 1, stiffness: omega ** 2, damping: 2 * omega };
}

export const quick = springOf(motion.quick);
export const move = springOf(motion.move);
/** 동작 줄이기를 켜도 서서히 나타나고 사라지는 것은 남긴다. */
export const fade = {
  duration: motion.fade,
  easing: Easing.out(Easing.quad),
  reduceMotion: ReduceMotion.Never,
};
