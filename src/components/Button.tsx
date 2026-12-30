import { StyleSheet, Text } from 'react-native';
import { colors, radius, size, space, type, weight } from '@/lib/theme';
import { PawLoading } from './PawLoading';
import { PressScale } from './PressScale';

export type ButtonKind = 'primary' | 'secondary' | 'dark' | 'danger';

const looks = {
  primary: {
    background: colors.action,
    pressed: colors.actionPressed,
    text: colors.text,
  },
  secondary: {
    background: colors.surface,
    pressed: colors.fill,
    text: colors.text,
  },
  dark: {
    background: colors.icon,
    pressed: colors.iconPressed,
    text: colors.surface,
  },
  danger: {
    background: colors.danger,
    pressed: colors.dangerPressed,
    text: colors.surface,
  },
};

type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  /** 있으면 진행 중이다. 눌리지 않고 하고 있는 일을 보여 준다. */
  busyLabel?: string;
  /** 좁은 창 안에서는 진행 중에 발바닥만 보이고 글은 읽어 주기만 한다. */
  compact?: boolean;
  /** 보조 버튼은 흰 면 위에서 빈 칸 색을 쓴다. */
  on?: 'background' | 'surface';
  disabled?: boolean;
};

export function Button({
  label,
  onPress,
  kind = 'primary',
  busyLabel,
  compact = false,
  on = 'background',
  disabled = false,
}: ButtonProps) {
  const look = looks[kind];
  const busy = busyLabel !== undefined;
  const off = busy || disabled;
  const outlined = kind === 'secondary' && on === 'background' && !off;
  const filled = kind === 'secondary' && on === 'surface';
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={busyLabel ?? label}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor: off || filled ? colors.fill : look.background },
        outlined && styles.outlined,
      ]}
      pressedStyle={{
        backgroundColor: filled ? colors.placeholder : look.pressed,
      }}
    >
      {busy ? <PawLoading /> : null}
      {busy && compact ? null : (
        <Text
          style={[
            styles.label,
            { color: look.text },
            disabled && styles.off,
            busy && styles.busy,
          ]}
        >
          {busyLabel ?? label}
        </Text>
      )}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: size.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
    borderRadius: radius.button,
    borderCurve: 'continuous',
  },
  outlined: { borderWidth: size.border, borderColor: colors.line },
  label: { ...type.body, fontWeight: weight.bold, textAlign: 'center' },
  off: { color: colors.textHint },
  busy: { color: colors.textSub },
});
