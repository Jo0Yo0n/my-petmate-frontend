import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { colors, radius, size, space, type } from '@/lib/theme';
import { Button } from './Button';
import { DogArt } from './DogArt';

type StatePanelProps = {
  /** awake는 비어 있거나 쉬는 중, lost는 불러오지 못했을 때다. */
  picture: 'awake' | 'lost';
  title: string;
  text?: string;
  action?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
  /** 카드 자리에서 쓰면 카드의 테두리 안에 그리고 제목을 줄인다. */
  inCard?: boolean;
};

export function StatePanel({
  picture,
  title,
  text,
  action,
  secondary,
  inCard = false,
}: StatePanelProps) {
  const lost = picture === 'lost';
  useEffect(() => {
    if (lost) AccessibilityInfo.announceForAccessibility(title);
  }, [lost, title]);
  return (
    <View style={[styles.panel, inCard && styles.card]}>
      <DogArt lost={lost} />
      <Text
        accessibilityRole="header"
        style={[styles.title, inCard && styles.cardTitle]}
      >
        {title}
      </Text>
      {text ? (
        <Text lineBreakStrategyIOS="hangul-word" style={styles.text}>
          {text}
        </Text>
      ) : null}
      {action || secondary ? (
        <View style={styles.actions}>
          {action ? <Button {...action} /> : null}
          {secondary ? (
            <Button
              kind="secondary"
              on={inCard ? 'surface' : 'background'}
              {...secondary}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.l,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: size.hairline,
    borderColor: colors.line,
    borderRadius: radius.card,
    borderCurve: 'continuous',
  },
  title: {
    ...type.title,
    color: colors.text,
    textAlign: 'center',
    marginTop: space.l,
  },
  cardTitle: type.heading,
  text: {
    ...type.body,
    color: colors.textSub,
    textAlign: 'center',
    marginTop: space.s,
  },
  actions: { alignSelf: 'stretch', gap: space.s, marginTop: space.l },
});
