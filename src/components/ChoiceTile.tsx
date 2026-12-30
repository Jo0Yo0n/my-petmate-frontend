import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, size, space, type, weight } from '@/lib/theme';
import { PawStamp } from './PawStamp';
import { PressScale } from './PressScale';

type ChoiceTileProps = {
  label: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  /** 하나만 고르면 radio, 여러 개를 고르면 checkbox */
  role: 'radio' | 'checkbox';
  disabled?: boolean;
  /** 있으면 그림이 위, 이름이 아래인 세로 타일이 된다. */
  children?: ReactNode;
};

export function ChoiceTile({
  label,
  description,
  selected,
  onPress,
  role,
  disabled = false,
  children,
}: ChoiceTileProps) {
  const copy = (
    <Text
      style={[
        styles.label,
        !children && styles.rowLabel,
        selected && styles.selectedLabel,
        disabled && styles.disabledLabel,
      ]}
    >
      {label}
    </Text>
  );
  return (
    <PressScale
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.tile,
        children ? styles.column : styles.row,
        description ? styles.twoLines : null,
        selected && styles.selected,
        disabled && styles.disabled,
      ]}
    >
      {children ?? (
        <View style={styles.copy}>
          {copy}
          {description ? (
            <Text style={styles.description}>{description}</Text>
          ) : null}
        </View>
      )}
      {children ? copy : null}
      <View style={children ? styles.corner : null}>
        <PawStamp visible={selected} />
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  tile: {
    backgroundColor: colors.surface,
    borderWidth: size.border,
    borderColor: colors.line,
    borderRadius: radius.button,
    borderCurve: 'continuous',
  },
  row: {
    minHeight: size.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingVertical: space.m,
    paddingLeft: space.l,
    paddingRight: space.m,
  },
  twoLines: { paddingVertical: 15 },
  column: {
    flex: 1,
    minHeight: 132,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.m,
    paddingTop: 34,
    paddingBottom: space.m,
    paddingHorizontal: space.xs,
  },
  corner: { position: 'absolute', top: space.s, right: space.s },
  selected: { backgroundColor: colors.selected, borderColor: colors.action },
  disabled: { backgroundColor: colors.fill, borderColor: colors.fill },
  copy: { flex: 1, gap: space.xxs },
  label: {
    ...type.body,
    fontWeight: weight.semibold,
    color: colors.text,
    textAlign: 'center',
  },
  rowLabel: { textAlign: 'left' },
  selectedLabel: { fontWeight: weight.bold },
  disabledLabel: { color: colors.textHint },
  description: { ...type.label, color: colors.textSub },
});
