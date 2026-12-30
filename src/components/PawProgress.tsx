import { StyleSheet, View } from 'react-native';
import { colors, space } from '@/lib/theme';
import { DesignIcon } from './DesignIcon';

/** 단계 표시. 지나온 단계까지 먹색이다. */
export function PawProgress({ step, total }: { step: number; total: number }) {
  return (
    <View
      accessible
      accessibilityLabel={`${total}단계 중 ${step}단계`}
      style={styles.track}
    >
      {Array.from({ length: total }, (_, index) => (
        <View key={index} style={index % 2 ? styles.right : styles.left}>
          <DesignIcon
            name="paw-print"
            size={20}
            color={index < step ? colors.icon : colors.muted}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', gap: space.s },
  left: { transform: [{ rotate: '-14deg' }, { translateY: 3 }] },
  right: { transform: [{ rotate: '14deg' }, { translateY: -3 }] },
});
