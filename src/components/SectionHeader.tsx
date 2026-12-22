import { StyleSheet, Text, View } from 'react-native';

export function SectionHeader({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.number}>{number}</Text>
      <View style={styles.sectionCopy}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {title}
        </Text>
        <Text style={styles.hint}>{description}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { flexDirection: 'row', gap: 11, marginTop: 32, marginBottom: 0 },
  number: {
    backgroundColor: '#F7EDD0',
    color: '#7B6027',
    borderRadius: 14,
    width: 28,
    height: 28,
    textAlign: 'center',
    lineHeight: 28,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  sectionCopy: { flex: 1, gap: 5 },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 23.8,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: '#332E24',
  },
  hint: { color: '#6C6457', fontSize: 13, lineHeight: 21 },
});
