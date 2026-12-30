import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { size, space } from '@/lib/theme';
import { IconButton } from './IconButton';
import { PawProgress } from './PawProgress';

/** 단계가 있는 화면의 위쪽 줄. 진행 표시는 양옆에 무엇이 있든 가운데에 놓는다. */
export function StepHeader({
  step,
  total,
  onBack,
  action,
}: {
  step: number;
  total: number;
  /** 없으면 뒤로 버튼을 두지 않는다. */
  onBack?: () => void;
  /** 오른쪽 글자 버튼 */
  action?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.side}>
        {onBack ? (
          <IconButton icon="arrow-left" label="뒤로" onPress={onBack} />
        ) : null}
      </View>
      <PawProgress step={step} total={total} />
      <View style={[styles.side, styles.right]}>{action}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.l,
    paddingBottom: space.m,
  },
  side: { flex: 1, alignItems: 'flex-start' },
  right: { alignItems: 'flex-end' },
});
