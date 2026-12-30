import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, space, type, weight } from '@/lib/theme';
import { FieldMessage } from './FieldMessage';

/** 하나만 고르는 타일 묶음. 제목, 타일, 안내, 오류를 차례로 놓는다. */
export function ChoiceGroup({
  label,
  hideLabel = false,
  row = false,
  help,
  error,
  children,
}: {
  label: string;
  /** 화면 제목이 이미 묻고 있으면 화면 읽기에만 쓴다. */
  hideLabel?: boolean;
  /** 타일을 옆으로 나란히 놓는다. */
  row?: boolean;
  help?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <View>
      {hideLabel ? null : (
        <Text accessibilityRole="header" style={styles.label}>
          {label}
        </Text>
      )}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={[styles.tiles, row && styles.row]}
      >
        {children}
      </View>
      {error ? <FieldMessage error={error} /> : null}
      {help ? <Text style={styles.help}>{help}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    ...type.body,
    fontWeight: weight.bold,
    color: colors.text,
    marginBottom: space.m,
  },
  tiles: { gap: space.s },
  row: { flexDirection: 'row' },
  help: { ...type.label, color: colors.textSub, marginTop: space.s },
});
