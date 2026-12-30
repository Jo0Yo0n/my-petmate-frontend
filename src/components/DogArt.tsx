import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';
import { move, quick } from '@/lib/motion';

const body = require('../../assets/icons/dog-body.png');
const head = require('../../assets/icons/dog-head.png');
const question = require('../../assets/icons/question.png');

/** 앱의 강아지 그림. lost면 고개를 한 번 갸웃하고 물음표가 뜬다. 장식이라 읽지 않는다. */
export function DogArt({ lost = false }: { lost?: boolean }) {
  const reducedMotion = useReducedMotion();
  const tilt = useSharedValue(lost && reducedMotion ? 1 : 0);
  const pop = useSharedValue(lost && reducedMotion ? 1 : 0);
  useEffect(() => {
    if (!lost || reducedMotion) return;
    tilt.set(withSpring(1, move));
    pop.set(withDelay(250, withSpring(1, quick)));
  }, [lost, reducedMotion, tilt, pop]);
  const headStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-13 * tilt.get()}deg` }],
  }));
  const questionStyle = useAnimatedStyle(() => ({
    opacity: pop.get(),
    transform: [{ scale: 0.4 + 0.6 * pop.get() }],
  }));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.art}
    >
      <Image source={body} style={styles.layer} />
      <Animated.Image
        source={head}
        style={[styles.layer, styles.head, headStyle]}
      />
      {lost ? (
        <Animated.Image
          source={question}
          style={[styles.layer, styles.question, questionStyle]}
        />
      ) : null}
    </View>
  );
}

// 세 그림은 같은 크기의 판(64×48)에 그려져 있어 겹치기만 하면 맞는다.
const styles = StyleSheet.create({
  art: { width: 140, height: 105 },
  layer: { position: 'absolute', width: 140, height: 105 },
  head: { transformOrigin: ['50%', '60.4%', 0] },
  question: { transformOrigin: ['84%', '33%', 0] },
});
