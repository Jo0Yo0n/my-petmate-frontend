import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { TextButton } from '@/components/TextButton';
import { colors, size, space } from '@/lib/theme';
import { consentItems, type ConsentKey } from '../useConsent';
import { ConsentItem } from './ConsentItem';

type ConsentDoc = Extract<
  (typeof consentItems)[number],
  { doc: string }
>['doc'];

/** 계정 단계 위에 여는 동의 시트. 세 항목을 모두 골라야 계속할 수 있다. */
export function ConsentSheet({
  visible,
  agreed,
  allAgreed,
  onToggle,
  onToggleAll,
  onRead,
  onContinue,
  onClose,
}: {
  visible: boolean;
  agreed: ConsentKey[];
  allAgreed: boolean;
  onToggle: (key: ConsentKey) => void;
  onToggleAll: () => void;
  onRead: (doc: ConsentDoc) => void;
  onContinue: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      title="가입하기 전에 확인해 주세요"
      description="모두 동의해야 가입할 수 있어요."
      visible={visible}
      onClose={onClose}
      footer={
        <Button
          label="동의하고 계속하기"
          disabled={!allAgreed}
          onPress={onContinue}
        />
      }
    >
      <View style={styles.items}>
        <View style={styles.row}>
          <ConsentItem
            label="모두 동의할게요"
            checked={allAgreed}
            onPress={onToggleAll}
          />
        </View>
        <View style={styles.line} />
        {consentItems.map((item) => (
          <View key={item.key} style={styles.row}>
            <ConsentItem
              label={item.label}
              required
              checked={agreed.includes(item.key)}
              onPress={() => onToggle(item.key)}
            />
            {'doc' in item ? (
              <TextButton
                label="보기"
                accessibilityLabel={item.readLabel}
                onPress={() => onRead(item.doc)}
              />
            ) : null}
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  items: { gap: space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  line: {
    height: size.hairline,
    marginVertical: space.xs,
    backgroundColor: colors.line,
  },
});
