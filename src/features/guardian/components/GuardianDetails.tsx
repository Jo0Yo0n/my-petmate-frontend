import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Guardian } from '@/api/guardians';
import { InfoLine } from '@/components/InfoLine';
import { Panel } from '@/components/Panel';
import { Switch } from '@/components/Switch';
import { regionName } from '@/domain/guardian/regionName';
import { colors, size, space, type } from '@/lib/theme';
import { formFromGuardian } from '../editForm';
import { useDiscoverySwitch } from '../useDiscoverySwitch';
import { GuardianArt } from './GuardianArt';
import { WalkTimeLines } from './WalkTimeLines';

const profileTypes = { individual: '개인', couple: '커플', family: '가족' };
const ART_WIDTH = 170;

function kindText({ profileType, gender }: Guardian) {
  const name = profileTypes[profileType];
  if (profileType !== 'individual' || !gender) return name;
  return `${name}, ${gender === 'female' ? '여성' : '남성'}`;
}

/** 내 정보의 읽기 전용 내용과 찾기 스위치 */
export function GuardianDetails({ guardian }: { guardian: Guardian }) {
  const { isOn, toggle } = useDiscoverySwitch(guardian);
  const { regions } = formFromGuardian(guardian).activity;
  return (
    <>
      <Panel>
        <View style={styles.me}>
          <GuardianArt
            type={guardian.profileType}
            gender={guardian.gender}
            width={ART_WIDTH}
          />
          <Text style={styles.nickname}>{guardian.nickname}</Text>
          <Text style={styles.kind}>{kindText(guardian)}</Text>
        </View>
      </Panel>
      <Panel>
        <Switch
          label="산책 친구 찾기"
          description={
            isOn ? '서로의 추천에 보여요' : '쉬는 중이라 추천에 보이지 않아요'
          }
          on={isOn}
          onPress={toggle}
        />
      </Panel>
      <Panel rows>
        <Group title="산책할 수 있는 시간" first>
          <WalkTimeLines slots={guardian.availableTimeSlots} />
        </Group>
        <Group title="자주 걷는 동네">
          {regions.length ? (
            regions.map((region) => (
              <InfoLine
                key={region.id}
                icon="map-pin"
                text={regionName(region, regions)}
              />
            ))
          ) : (
            <InfoLine icon="map-pin" text="아직 고르지 않았어요" />
          )}
        </Group>
        <Group title="로그인 이메일">
          <InfoLine icon="user" text={guardian.email} />
        </Group>
      </Panel>
    </>
  );
}

function Group({
  title,
  first = false,
  children,
}: {
  title: string;
  first?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={[styles.group, !first && styles.divided]}>
      <Text style={styles.groupTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  me: { alignItems: 'center' },
  nickname: {
    ...type.title,
    color: colors.text,
    textAlign: 'center',
    marginTop: space.s,
  },
  kind: { ...type.body, color: colors.textSub },
  group: { gap: space.s, paddingVertical: space.m },
  divided: { borderTopWidth: size.hairline, borderColor: colors.line },
  groupTitle: { ...type.label, color: colors.textSub },
});
