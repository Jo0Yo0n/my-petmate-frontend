import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { usePhotoPicker } from '@/hooks/usePhotoPicker';
import { PhotoAvatarButton } from '@/components/PhotoAvatarButton';
import { PawLoading } from '@/components/PawLoading';
import { colors, space, type } from '@/lib/theme';

export function ProfilePhotoPicker() {
  const [uri, setUri] = useState<string>();
  const { openPhotoMenu, isPicking } = usePhotoPicker({
    title: '프로필 사진',
    uri,
    onChange: setUri,
  });
  return (
    <View style={styles.editor}>
      <PhotoAvatarButton
        uri={uri}
        placeholderIcon="user"
        accessibilityLabel="보호자 사진 변경"
        imageLabel="선택한 보호자 사진"
        disabled={isPicking}
        onPress={openPhotoMenu}
      />
      <Text style={styles.label}>프로필 사진 (선택)</Text>
      {isPicking ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="사진을 불러오는 중"
          accessibilityState={{ busy: true }}
        >
          <PawLoading />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { alignItems: 'center', gap: space.m },
  label: { ...type.label, color: colors.textSub },
});
