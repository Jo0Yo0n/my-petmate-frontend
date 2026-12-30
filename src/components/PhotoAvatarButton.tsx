import { Image, Pressable, StyleSheet, View } from 'react-native';
import { colors } from '@/lib/theme';
import { DesignIcon, type DesignIconName } from './DesignIcon';

type PhotoAvatarButtonProps = {
  uri?: string;
  placeholderIcon: DesignIconName;
  accessibilityLabel: string;
  imageLabel: string;
  disabled?: boolean;
  onPress: () => void;
};

export function PhotoAvatarButton({
  uri,
  placeholderIcon,
  accessibilityLabel,
  imageLabel,
  disabled = false,
  onPress,
}: PhotoAvatarButtonProps) {
  return (
    <View style={styles.control}>
      {uri ? (
        <Image
          accessible
          accessibilityLabel={imageLabel}
          source={{ uri }}
          style={styles.photo}
        />
      ) : (
        <View style={styles.avatar}>
          <DesignIcon name={placeholderIcon} size={40} color={colors.textSub} />
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        disabled={disabled}
        hitSlop={6}
        onPress={onPress}
        style={styles.camera}
      >
        <DesignIcon name="camera" size={17} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  control: { width: 96, height: 96 },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { width: 96, height: 96, borderRadius: 48, resizeMode: 'cover' },
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
