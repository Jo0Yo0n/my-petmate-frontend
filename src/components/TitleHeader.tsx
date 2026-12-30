import { StyleSheet, Text, View } from 'react-native';
import { colors, size, space, type, weight } from '@/lib/theme';
import { IconButton } from './IconButton';

/** 왼쪽 뒤로 버튼과 가운데 굵은 제목. 제목이 본문에 있으면 뒤로 버튼만 둔다. */
export function TitleHeader({
  title,
  onBack,
}: {
  title?: string;
  onBack: () => void;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.side}>
        <IconButton icon="arrow-left" label="뒤로" onPress={onBack} />
      </View>
      {title ? (
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      ) : null}
      <View style={styles.side} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.l,
    paddingBottom: space.m,
  },
  side: { flexGrow: 1, flexBasis: size.touch },
  title: {
    ...type.body,
    flexShrink: 1,
    fontWeight: weight.bold,
    color: colors.text,
    textAlign: 'center',
  },
});
