import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DesignIcon, type DesignIconName } from './DesignIcon';

export function Section({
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

export function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
  layout = 'type',
  disabledKeys = [],
}: {
  layout?: 'type' | 'gender' | 'discovery';
  label: string;
  options: readonly (readonly [T, string, DesignIconName?, string?])[];
  value: T | undefined;
  onChange: (value: T) => void;
  error?: string;
  // 고를 수 없는 선택지. 고른 값은 그대로 활성으로 보인다.
  disabledKeys?: readonly T[];
}) {
  return (
    <View
      style={[styles.choicesGroup, layout === 'gender' && styles.genderGroup]}
      accessibilityLabel={label}
    >
      <View
        style={[
          styles.choices,
          layout === 'discovery' && styles.discoveryChoices,
        ]}
      >
        {options.map(([key, title, icon, description]) => (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityLabel={title}
            accessibilityHint={description}
            accessibilityState={{
              checked: value === key,
              disabled: disabledKeys.includes(key),
            }}
            hitSlop={layout === 'gender' ? 2 : undefined}
            disabled={disabledKeys.includes(key)}
            onPress={() => onChange(key)}
            style={[
              styles.choice,
              layout === 'type' && styles.typeChoice,
              layout === 'discovery' && styles.discoveryChoice,
              layout === 'gender' && styles.genderChoice,
              disabledKeys.includes(key) && styles.disabledChoice,
              value === key && styles.selected,
              value === key && layout === 'type' && styles.selectedType,
              value === key &&
                layout === 'discovery' &&
                styles.selectedDiscovery,
            ]}
          >
            {layout !== 'gender' ? (
              <View
                style={[
                  styles.radio,
                  layout === 'type' && styles.typeRadio,
                  layout === 'discovery' && styles.discoveryRadio,
                  value === key && styles.checkedRadio,
                ]}
              >
                {value === key ? <View style={styles.radioDot} /> : null}
              </View>
            ) : null}
            {icon ? (
              <DesignIcon
                name={icon}
                size={layout === 'type' ? 25 : 24}
                color={layout === 'type' ? '#746C58' : '#8D6B24'}
              />
            ) : null}
            <View
              style={layout === 'type' ? styles.typeCopy : styles.choiceCopy}
            >
              <Text
                style={[
                  styles.choiceTitle,
                  layout === 'gender' && styles.genderText,
                ]}
              >
                {title}
              </Text>
              {description ? (
                <Text style={styles.caption}>{description}</Text>
              ) : null}
            </View>
          </Pressable>
        ))}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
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
  choicesGroup: { marginTop: 20, marginBottom: 0, gap: 8 },
  choiceLegend: {
    color: '#332E24',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 22.4,
    marginBottom: 7,
  },
  choices: { flexDirection: 'row', gap: 8 },
  discoveryChoices: { flexDirection: 'column', gap: 10 },
  choice: {
    borderWidth: 1,
    borderColor: '#E4DED0',
    borderRadius: 18,
    backgroundColor: '#FFFEFB',
  },
  typeChoice: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 5,
    paddingTop: 19,
    paddingBottom: 14,
    gap: 9,
  },
  typeCopy: { alignItems: 'center', gap: 5 },
  choiceCopy: { flex: 1, gap: 3 },
  discoveryChoice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 18,
    paddingLeft: 16,
    paddingRight: 42,
    borderRadius: 17,
  },
  genderChoice: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    borderRadius: 13,
  },
  disabledChoice: { opacity: 0.4 },
  genderText: { fontSize: 14, fontWeight: '400' },
  selected: {
    backgroundColor: '#F7EDD0',
    borderColor: '#8D6B24',
    borderWidth: 2,
  },
  selectedType: { paddingTop: 18, paddingBottom: 13, paddingHorizontal: 4 },
  selectedDiscovery: { paddingVertical: 17, paddingLeft: 15, paddingRight: 41 },
  choiceTitle: {
    color: '#332E24',
    fontSize: 15,
    lineHeight: 22.5,
    fontWeight: '600',
  },
  caption: { color: '#6C6457', fontSize: 13, lineHeight: 21 },
  radio: {
    width: 17,
    height: 17,
    borderWidth: 1,
    borderColor: '#978B75',
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFEFB',
  },
  typeRadio: { position: 'absolute', top: 10, right: 10 },
  discoveryRadio: {
    position: 'absolute',
    right: 16,
  },
  checkedRadio: { borderColor: '#846518' },
  radioDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#846518',
  },
  genderGroup: { marginTop: 12, marginBottom: 4 },
  error: { color: '#B42318', fontSize: 13, lineHeight: 21 },
});
