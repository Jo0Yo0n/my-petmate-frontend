import { StyleSheet, Text, View } from 'react-native';
import { colors, size, space, type, weight } from '@/lib/theme';
import { DesignIcon, type DesignIconName } from './DesignIcon';

/** 왼쪽 아이콘과 굵은 답 한 줄. 읽기만 하므로 배경과 테두리가 없다. */
export function InfoLine({
  icon,
  text,
}: {
  icon: DesignIconName;
  text: string;
}) {
  return (
    <View style={styles.line}>
      <DesignIcon name={icon} size={size.infoIcon} />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  text: {
    ...type.body,
    flex: 1,
    fontWeight: weight.bold,
    color: colors.text,
  },
});
