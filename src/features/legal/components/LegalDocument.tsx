import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TextButton } from '@/components/TextButton';
import { colors, radius, size, space, type, weight } from '@/lib/theme';
import type { LegalBlock, LegalDoc, LegalText } from '../types';

/** 제목과 소제목, 본문만 있는 글. */
export function LegalDocument({
  document,
  onOpen,
}: {
  document: LegalText;
  onOpen: (doc: LegalDoc) => void;
}) {
  return (
    <View>
      <Text accessibilityRole="header" style={styles.title}>
        {document.title}
      </Text>
      <Text style={styles.note}>
        <Copy text={document.note} />
      </Text>
      {document.sections.map(({ heading, blocks }, index) => (
        <View key={index} style={styles.section}>
          {heading ? (
            <Text accessibilityRole="header" style={styles.heading}>
              {heading}
            </Text>
          ) : null}
          {blocks.map((block, order) => (
            <Block key={order} block={block} onOpen={onOpen} />
          ))}
        </View>
      ))}
    </View>
  );
}

function Block({
  block,
  onOpen,
}: {
  block: LegalBlock;
  onOpen: (doc: LegalDoc) => void;
}) {
  switch (block.kind) {
    case 'text':
      return (
        <Text style={styles.body}>
          <Copy text={block.text} />
        </Text>
      );
    case 'list':
      return block.items.map((item, index) => (
        <View key={index} style={styles.item}>
          <Text style={styles.body}>
            {block.ordered ? `${index + 1}.` : '•'}
          </Text>
          <Text style={[styles.body, styles.itemText]}>
            <Copy text={item} />
          </Text>
        </View>
      ));
    case 'uses':
      return block.items.map((use) => (
        <View key={use.purpose} style={styles.use}>
          <UseLine name="목적">
            <Text style={styles.purpose}>{use.purpose}</Text>
          </UseLine>
          <UseLine name="항목">
            <Copy text={use.items} />
          </UseLine>
          <UseLine name="기간">
            <Text style={styles.period}>
              <Copy text={use.period} />
            </Text>
          </UseLine>
        </View>
      ));
    case 'link':
      return (
        <TextButton label={block.label} onPress={() => onOpen(block.doc)} />
      );
  }
}

function UseLine({ name, children }: { name: string; children: ReactNode }) {
  return (
    <View accessible style={styles.useLine}>
      <Text style={[styles.body, styles.useName]}>{name}</Text>
      <Text style={[styles.body, styles.itemText]}>{children}</Text>
    </View>
  );
}

/** [[ ]]로 감싼 자리는 운영자가 채울 곳이라 회색 바탕으로 표시한다. */
function Copy({ text }: { text: string }) {
  return text.split(/\[\[(.+?)\]\]/).map((part, index) =>
    index % 2 ? (
      <Text key={index} style={styles.blank}>
        {` ${part} `}
      </Text>
    ) : (
      part
    ),
  );
}

const styles = StyleSheet.create({
  title: { ...type.title, color: colors.text, marginBottom: space.s },
  note: { ...type.label, color: colors.textSub },
  section: { gap: space.s, marginTop: space.xl },
  heading: { ...type.body, fontWeight: weight.bold, color: colors.text },
  body: { ...type.document, color: colors.text },
  item: { flexDirection: 'row', gap: space.s },
  itemText: { flex: 1 },
  use: {
    gap: space.s,
    paddingVertical: space.m,
    paddingHorizontal: space.l,
    borderRadius: radius.field,
    borderCurve: 'continuous',
    borderWidth: size.hairline,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  useLine: { flexDirection: 'row', gap: space.m },
  useName: { color: colors.textSub },
  purpose: { fontWeight: weight.bold },
  period: {
    fontSize: type.heading.fontSize,
    fontWeight: weight.bold,
    textDecorationLine: 'underline',
  },
  blank: { fontWeight: weight.semibold, backgroundColor: colors.fill },
});
