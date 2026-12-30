import { StyleSheet } from 'react-native';
import { colors, size } from '@/lib/theme';
import { DesignIcon, type DesignIconName } from './DesignIcon';
import { PressScale } from './PressScale';

/** 뒤로, 닫기처럼 글자가 없는 원 모양 버튼 */
export function IconButton({
  icon,
  label,
  onPress,
  on = 'background',
}: {
  icon: DesignIconName;
  label: string;
  onPress: () => void;
  on?: 'background' | 'surface';
}) {
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.button,
        on === 'background' ? styles.onBackground : styles.onSurface,
      ]}
      pressedStyle={styles.pressed}
    >
      <DesignIcon name={icon} size={on === 'background' ? size.icon : 20} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: size.touch,
    height: size.touch,
    borderRadius: size.touch / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onBackground: {
    backgroundColor: colors.surface,
    borderWidth: size.hairline,
    borderColor: colors.line,
  },
  onSurface: { backgroundColor: colors.fill },
  pressed: { backgroundColor: colors.placeholder },
});
