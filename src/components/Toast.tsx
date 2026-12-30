import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
} from 'react-native-reanimated';
import { colors, motion, radius, size, space, type, weight } from '@/lib/theme';
import { DesignIcon } from './DesignIcon';

/** changed는 상대나 다른 기기에서 먼저 바뀐 일이다. 사용자의 실패가 아니다. */
export type ToastKind = 'done' | 'failed' | 'changed';
type Toast = { kind: ToastKind; text: string };

const looks = {
  done: {
    mark: colors.action,
    icon: 'paw-print',
    iconColor: colors.icon,
    ms: 1800,
  },
  failed: {
    mark: colors.danger,
    icon: 'bang',
    iconColor: colors.surface,
    ms: 3000,
  },
  changed: {
    mark: colors.surface,
    icon: 'bang',
    iconColor: colors.icon,
    ms: 1800,
  },
} as const;

const ToastContext = createContext<{
  show: (toast: Toast) => void;
  /** 아래에 고정한 것의 높이를 알린다. 돌려받은 함수를 부르면 되돌린다. */
  reserve: (height: number) => () => void;
}>({ show: () => {}, reserve: () => () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast & { id: number }>();
  const [insets, setInsets] = useState<{ height: number }[]>([]);

  const show = useCallback((next: Toast) => {
    setToast((current) => ({ ...next, id: (current?.id ?? 0) + 1 }));
    AccessibilityInfo.announceForAccessibility(next.text);
  }, []);
  const reserve = useCallback((height: number) => {
    const inset = { height };
    setInsets((current) => [...current, inset]);
    return () =>
      setInsets((current) => current.filter((item) => item !== inset));
  }, []);
  const value = useMemo(() => ({ show, reserve }), [show, reserve]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), looks[toast.kind].ms);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={value}>
      <View style={styles.container}>
        {children}
        {/* 화면이 겹쳐 있으면 가장 나중에 연 화면의 높이를 쓴다. */}
        <View
          pointerEvents="box-none"
          style={[
            styles.layer,
            { bottom: (insets.at(-1)?.height ?? 0) + space.m },
          ]}
        >
          {toast ? <ToastCard key={toast.id} {...toast} /> : null}
        </View>
      </View>
    </ToastContext.Provider>
  );
}

function ToastCard({ kind, text }: Toast) {
  const look = looks[kind];
  return (
    <Animated.View
      accessible
      accessibilityRole={kind === 'failed' ? 'alert' : undefined}
      accessibilityLabel={text}
      entering={FadeIn.duration(motion.fade).reduceMotion(ReduceMotion.Never)}
      exiting={FadeOut.duration(motion.fade).reduceMotion(ReduceMotion.Never)}
      style={[styles.toast, kind === 'failed' && styles.failed]}
    >
      <View style={[styles.mark, { backgroundColor: look.mark }]}>
        <DesignIcon name={look.icon} size={14} color={look.iconColor} />
      </View>
      <Text
        lineBreakStrategyIOS="hangul-word"
        style={[styles.text, kind === 'failed' && styles.failedText]}
      >
        {text}
      </Text>
    </Animated.View>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/** 지금 화면이 아래에 고정한 것의 높이. 짧은 알림은 그보다 12 위에 뜬다. */
export function useToastInset(height: number) {
  const { reserve } = useToast();
  useEffect(() => reserve(height), [reserve, height]);
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  layer: {
    position: 'absolute',
    left: space.l,
    right: space.l,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingVertical: space.m,
    paddingLeft: space.m,
    paddingRight: space.l,
    borderRadius: radius.panel,
    borderCurve: 'continuous',
    backgroundColor: colors.icon,
  },
  failed: {
    backgroundColor: colors.dangerFill,
    borderWidth: size.border,
    borderColor: colors.danger,
  },
  mark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...type.label,
    fontWeight: weight.semibold,
    color: colors.surface,
    flexShrink: 1,
  },
  failedText: { color: colors.danger },
});
