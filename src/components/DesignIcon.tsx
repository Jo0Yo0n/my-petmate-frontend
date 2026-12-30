import { Image } from 'react-native';
import { colors, size as sizes } from '@/lib/theme';

// SVG 원본은 docs/design-assets에 있다. 앱에는 SVG를 그리는 패키지가 없어 PNG로 바꿔 쓴다.
const icons = {
  camera: require('../../assets/icons/camera.png'),
  'map-pin': require('../../assets/icons/map-pin.png'),
  check: require('../../assets/icons/check.png'),
  'arrow-left': require('../../assets/icons/arrow-left.png'),
  'paw-print': require('../../assets/icons/paw-print.png'),
  user: require('../../assets/icons/user.png'),
  users: require('../../assets/icons/users.png'),
  house: require('../../assets/icons/house.png'),
  sun: require('../../assets/icons/sun.png'),
  moon: require('../../assets/icons/moon.png'),
  leaf: require('../../assets/icons/leaf.png'),
  'caret-right': require('../../assets/icons/caret-right.png'),
  'caret-down': require('../../assets/icons/caret-down.png'),
  x: require('../../assets/icons/x.png'),
  bang: require('../../assets/icons/bang.png'),
  dog: require('../../assets/icons/dog.png'),
  'dots-three': require('../../assets/icons/dots-three.png'),
  eye: require('../../assets/icons/eye.png'),
  'eye-off': require('../../assets/icons/eye-off.png'),
  health: require('../../assets/icons/health.png'),
  heart: require('../../assets/icons/heart.png'),
  'time-morning': require('../../assets/icons/time-morning.png'),
  'time-forenoon': require('../../assets/icons/time-forenoon.png'),
  'time-afternoon': require('../../assets/icons/time-afternoon.png'),
  'time-evening': require('../../assets/icons/time-evening.png'),
};
export type DesignIconName = keyof typeof icons;
export function DesignIcon({
  name,
  size = sizes.icon,
  color = colors.icon,
}: {
  name: DesignIconName;
  size?: number;
  color?: string;
}) {
  return (
    <Image
      source={icons[name]}
      accessible={false}
      style={{ width: size, height: size, tintColor: color }}
    />
  );
}
