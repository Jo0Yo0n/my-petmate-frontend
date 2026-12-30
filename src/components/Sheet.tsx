import { useEffect, type ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePresence } from '@/hooks/usePresence';
import { fade, move, quick } from '@/lib/motion';
import { colors, radius, space, type } from '@/lib/theme';
import { FadeEdge } from './FadeEdge';
import { IconButton } from './IconButton';

const EXIT_MS = 300;
// 이만큼 내리거나 이보다 빠르게(1초에) 내리면 닫는다.
const CLOSE_DISTANCE = 90;
const CLOSE_VELOCITY = 500;

type SheetProps = {
  title: string;
  description?: string;
  visible: boolean;
  onClose: () => void;
  /** 아래에 고정할 버튼 */
  footer?: ReactNode;
  children: ReactNode;
};

/** 아래에서 올라오는 흰 판. 바깥이나 X를 누르거나 위쪽을 끌어내리면 닫힌다. */
export function Sheet({
  title,
  description,
  visible,
  onClose,
  footer,
  children,
}: SheetProps) {
  const present = usePresence(visible, EXIT_MS);
  const { height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const offset = useSharedValue(height);
  const velocity = useSharedValue(0);
  const shown = useSharedValue(0);
  // 끌기와 버튼이 겹쳐도 한 번만 닫는다.
  const closing = useSharedValue(false);

  useEffect(() => {
    if (visible) closing.set(false);
    shown.set(withTiming(visible ? 1 : 0, fade));
    if (reducedMotion) return offset.set(0);
    if (visible) {
      offset.set(withSpring(0, move));
    } else {
      offset.set(
        withSpring(height, {
          ...quick,
          velocity: velocity.get(),
          overshootClamping: true,
        }),
      );
      velocity.set(0);
    }
  }, [visible, reducedMotion, height, offset, velocity, shown, closing]);

  function close() {
    if (closing.get()) return;
    closing.set(true);
    onClose();
  }

  const drag = Gesture.Pan()
    .onUpdate((event) => {
      offset.set(Math.max(0, event.translationY));
    })
    .onEnd((event) => {
      if (
        event.translationY > CLOSE_DISTANCE ||
        event.velocityY > CLOSE_VELOCITY
      ) {
        velocity.set(event.velocityY);
        scheduleOnRN(close);
        return;
      }
      offset.set(
        withSpring(0, {
          ...quick,
          velocity: event.velocityY,
          overshootClamping: true,
        }),
      );
    });

  const dim = useAnimatedStyle(() => ({ opacity: shown.get() }));
  const panel = useAnimatedStyle(() => ({
    opacity: reducedMotion ? shown.get() : 1,
    transform: [{ translateY: offset.get() }],
  }));

  if (!present) return null;
  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={close}
    >
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[styles.dim, dim]} />
        <Pressable
          testID="sheet-outside"
          accessible={false}
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          accessibilityViewIsModal
          pointerEvents={visible ? 'auto' : 'none'}
          style={[styles.panel, { maxHeight: height * 0.92 }, panel]}
        >
          <GestureDetector gesture={drag}>
            <View style={styles.header}>
              <View style={styles.copy}>
                <Text accessibilityRole="header" style={styles.title}>
                  {title}
                </Text>
                {description ? (
                  <Text style={styles.description}>{description}</Text>
                ) : null}
              </View>
              <IconButton icon="x" label="닫기" on="surface" onPress={close} />
            </View>
          </GestureDetector>
          <ScrollView
            alwaysBounceVertical={false}
            showsVerticalScrollIndicator={false}
            style={styles.scroll}
            contentContainerStyle={styles.content}
          >
            {children}
          </ScrollView>
          <SafeAreaView edges={{ bottom: 'maximum' }} style={styles.footer}>
            {footer ? <FadeEdge color={colors.surface} /> : null}
            {footer}
          </SafeAreaView>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: colors.dim },
  panel: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    borderCurve: 'continuous',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.m,
    paddingTop: space.xl,
    paddingHorizontal: space.l,
    paddingBottom: space.m,
  },
  copy: { flex: 1, gap: space.xs },
  title: { ...type.heading, color: colors.text },
  description: { ...type.body, color: colors.textSub },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: space.l, paddingBottom: space.l },
  footer: { paddingHorizontal: space.l, paddingBottom: space.m },
});
