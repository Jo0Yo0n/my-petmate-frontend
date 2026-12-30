import { useEffect, type ReactNode } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { usePresence } from '@/hooks/usePresence';
import { fade, quick } from '@/lib/motion';
import { colors, motion, radius, space, type } from '@/lib/theme';
import { Button, type ButtonKind } from './Button';
import { FieldMessage } from './FieldMessage';

type FrameProps = {
  visible: boolean;
  title: string;
  text: string;
  error?: string;
  picture?: ReactNode;
  onOutside: () => void;
  /** 바깥을 눌러도 닫히지 않는 창은 살짝 흔들린다. */
  shakes?: boolean;
  children: ReactNode;
};

/** 화면 가운데의 흰 창. 하단 탭도 덮도록 Modal 위에 그린다. */
function DialogFrame({
  visible,
  title,
  text,
  error,
  picture,
  onOutside,
  shakes = false,
  children,
}: FrameProps) {
  const present = usePresence(visible, motion.fade);
  const reducedMotion = useReducedMotion();
  const shown = useSharedValue(0);
  const scale = useSharedValue(1);
  const shift = useSharedValue(0);
  useEffect(() => {
    if (visible && !reducedMotion) {
      if (shown.get() === 0) scale.set(0.94);
      scale.set(withSpring(1, quick));
    }
    shown.set(withTiming(visible ? 1 : 0, fade));
  }, [visible, reducedMotion, shown, scale]);
  const dim = useAnimatedStyle(() => ({ opacity: shown.get() }));
  const card = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateX: shift.get() }, { scale: scale.get() }],
  }));

  function pressOutside() {
    if (!visible) return;
    onOutside();
    if (!shakes || reducedMotion) return;
    const step = (value: number) => withTiming(value, { duration: 60 });
    shift.set(withSequence(step(-7), step(7), step(-5), step(5), step(0)));
  }

  if (!present) return null;
  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={pressOutside}
    >
      <Animated.View style={[styles.dim, dim]} />
      <View style={styles.center}>
        <Pressable
          testID="dialog-outside"
          accessible={false}
          onPress={pressOutside}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          accessibilityViewIsModal
          pointerEvents={visible ? 'auto' : 'none'}
          style={[styles.card, card]}
        >
          {picture ? <View style={styles.picture}>{picture}</View> : null}
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          <Text lineBreakStrategyIOS="hangul-word" style={styles.text}>
            {text}
          </Text>
          <FieldMessage error={error} />
          <View style={styles.actions}>{children}</View>
        </Animated.View>
      </View>
    </Modal>
  );
}

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  /** 꼭 알아야 할 결과 하나만 쓴다. */
  text: string;
  confirmLabel: string;
  /** 요청하는 동안 읽어 줄 말 */
  busyLabel?: string;
  kind?: ButtonKind;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  /** 없으면 취소할 수 없는 창이다. 취소 버튼을 두지 않고 바깥을 눌러도 닫히지 않는다. */
  onCancel?: () => void;
};

/** 예·아니요만 묻는 창. 바깥을 누르면 취소한 것과 같다. */
export function ConfirmDialog({
  visible,
  title,
  text,
  confirmLabel,
  busyLabel = confirmLabel,
  kind = 'danger',
  busy = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  // 글자가 커서 나란히 둘 수 없으면 위아래로 쌓고 하는 버튼을 위에 둔다.
  const stacked = useWindowDimensions().fontScale > 1.35;
  return (
    <DialogFrame
      visible={visible}
      title={title}
      text={text}
      error={busy ? undefined : error}
      shakes={!onCancel}
      onOutside={() => {
        if (!busy) onCancel?.();
      }}
    >
      <View style={stacked ? styles.stack : styles.row}>
        {onCancel ? (
          <View style={stacked ? null : styles.half}>
            <Button
              label="취소"
              kind="secondary"
              on="surface"
              disabled={busy}
              onPress={onCancel}
            />
          </View>
        ) : null}
        <View style={stacked ? null : styles.half}>
          <Button
            label={confirmLabel}
            kind={kind}
            busyLabel={busy ? busyLabel : undefined}
            compact
            onPress={onConfirm}
          />
        </View>
      </View>
    </DialogFrame>
  );
}

/** 모르고 지나가면 안 되는 일을 알리는 창. 버튼을 눌러야 닫힌다. */
export function AlertDialog({
  visible,
  title,
  text,
  label,
  picture,
  onPress,
}: {
  visible: boolean;
  title: string;
  text: string;
  label: string;
  picture?: ReactNode;
  onPress: () => void;
}) {
  return (
    <DialogFrame
      visible={visible}
      title={title}
      text={text}
      picture={picture}
      onOutside={() => {}}
      shakes
    >
      <Button label={label} onPress={onPress} />
    </DialogFrame>
  );
}

const styles = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFill, backgroundColor: colors.dim },
  center: { flex: 1, justifyContent: 'center', padding: space.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    paddingTop: space.xl,
    paddingHorizontal: space.l,
    paddingBottom: space.l,
  },
  picture: { alignItems: 'center', marginBottom: space.m },
  title: {
    ...type.heading,
    color: colors.text,
    textAlign: 'center',
    marginBottom: space.s,
  },
  text: { ...type.body, color: colors.textSub, textAlign: 'center' },
  actions: { marginTop: space.l },
  row: { flexDirection: 'row', gap: space.s },
  stack: { flexDirection: 'column-reverse', gap: space.s },
  half: { flex: 1 },
});
