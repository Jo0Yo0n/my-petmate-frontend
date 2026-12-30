import { StyleSheet, View } from 'react-native';
import { Bone, BoneGroup } from '@/components/Bone';
import { Panel } from '@/components/Panel';
import { space } from '@/lib/theme';

/** 내 정보가 들어올 자리 */
export function GuardianBones() {
  return (
    <BoneGroup style={styles.group}>
      <Panel>
        <View style={styles.me}>
          <Bone width={170} height={108} />
          <Bone width={120} height={28} />
          <Bone width={80} height={18} />
        </View>
      </Panel>
      <Panel>
        <Bone width="60%" height={44} />
      </Panel>
      <Panel>
        <View style={styles.lines}>
          <Bone width="40%" height={16} />
          <Bone width="70%" height={26} />
          <Bone width="40%" height={16} />
          <Bone width="55%" height={26} />
        </View>
      </Panel>
    </BoneGroup>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.m },
  me: { alignItems: 'center', gap: space.s },
  lines: { gap: space.m },
});
