import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { fade, move } from '@/lib/motion';
import { colors } from '@/lib/theme';

// 앞 단계는 왼쪽으로 30%, 다음 단계는 오른쪽 끝에서 기다린다.
const BEHIND = -0.3;
const AHEAD = 1;
const LEAVE_MS = 500;

type StepPagerProps = {
  step: number;
  /** 옮기는 동안에는 앞뒤 두 단계를 함께 그리므로 단계를 받아 내용을 돌려준다. */
  children: (step: number) => ReactNode;
};

/** 단계를 옮길 때 다음 화면은 오른쪽에서 들어오고, 뒤로는 반대로 움직인다. */
export function StepPager({ step, children }: StepPagerProps) {
  const reducedMotion = useReducedMotion();
  const [pages, setPages] = useState<{ current: number; leaving?: number }>({
    current: step,
  });
  if (pages.current !== step)
    setPages({
      current: step,
      leaving: reducedMotion ? undefined : pages.current,
    });

  const { leaving } = pages;
  useEffect(() => {
    if (leaving === undefined) return;
    const timer = setTimeout(() => setPages({ current: step }), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [step, leaving]);

  // 뒤 단계가 늘 위에 놓이도록 순서대로 그린다.
  const shown = leaving === undefined ? [step] : [step, leaving].sort();
  return (
    <View style={styles.pager}>
      {shown.map((page) => (
        <Page
          key={page}
          place={page === step ? 0 : page < step ? BEHIND : AHEAD}
          from={
            leaving === undefined ? undefined : leaving < step ? AHEAD : BEHIND
          }
        >
          {children(page)}
        </Page>
      ))}
    </View>
  );
}

/** 움직이는 도중에 되돌아가도 지금 자리에서 이어서 움직인다. */
function Page({
  place,
  from,
  children,
}: {
  /** 있어야 할 자리. 화면 폭을 1로 본다. */
  place: number;
  /** 처음 나타나는 자리. 없으면 제자리에서 서서히 나타난다. */
  from?: number;
  children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const position = useSharedValue(from ?? 0);
  const opacity = useSharedValue(from === undefined ? 0 : 1);
  useEffect(() => {
    position.set(withSpring(place, move));
    opacity.set(withTiming(1, fade));
  }, [place, position, opacity]);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateX: position.get() * width }],
  }));
  const hidden = place !== 0;
  return (
    <Animated.View
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      pointerEvents={hidden ? 'none' : 'auto'}
      style={[styles.page, style]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pager: { flex: 1, overflow: 'hidden' },
  page: { ...StyleSheet.absoluteFill, backgroundColor: colors.background },
});
