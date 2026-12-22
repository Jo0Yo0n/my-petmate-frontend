import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from './PrimaryButton';

/** 불러오기 실패 안내와 다시 시도 버튼 */
export function ErrorCard({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.card}>
      <Text accessibilityRole="alert" style={styles.message}>
        {message}
      </Text>
      <PrimaryButton label="다시 시도" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFEFB',
    borderWidth: 1,
    borderColor: '#E9E0CD',
    borderRadius: 24,
    padding: 20,
    gap: 8,
  },
  message: { color: '#332E24', fontSize: 15 },
});
