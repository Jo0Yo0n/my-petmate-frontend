import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';
import { colors, space, type, weight } from '@/lib/theme';

/** 칸 아래 한 줄. 오류가 있으면 도움말 자리에 오류를 쓰고 바로 읽어 준다. */
export function FieldMessage({
  help,
  error,
}: {
  help?: string;
  error?: string;
}) {
  useEffect(() => {
    if (error)
      AccessibilityInfo.announceForAccessibilityWithOptions(error, {
        queue: true,
      });
  }, [error]);
  if (error)
    return (
      <Text
        lineBreakStrategyIOS="hangul-word"
        accessibilityRole="alert"
        style={[styles.message, styles.error]}
      >
        {error}
      </Text>
    );
  return help ? (
    <Text lineBreakStrategyIOS="hangul-word" style={styles.message}>
      {help}
    </Text>
  ) : null;
}

const styles = StyleSheet.create({
  message: { ...type.label, color: colors.textSub, marginTop: space.s },
  error: { fontWeight: weight.semibold, color: colors.danger },
});
