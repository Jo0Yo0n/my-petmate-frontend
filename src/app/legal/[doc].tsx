import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconButton } from '@/components/IconButton';
import { LegalDocument } from '@/features/legal/components/LegalDocument';
import { isLegalDoc, legalTexts } from '@/features/legal/documents';
import { colors, space } from '@/lib/theme';

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** 이용약관, 수집·이용 동의, 처리방침. 로그인하지 않아도 볼 수 있다. */
export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const isKnown = isLegalDoc(doc);
  useEffect(() => {
    if (!isKnown) leave();
  }, [isKnown]);
  if (!isKnown) return null;
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" label="뒤로" onPress={leave} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <LegalDocument
          document={legalTexts[doc]}
          onOpen={(next) => router.push(`/legal/${next}`)}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: space.l, paddingBottom: space.m },
  content: { paddingHorizontal: space.l, paddingBottom: space.xl },
});
