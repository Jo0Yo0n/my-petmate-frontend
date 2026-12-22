import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { components } from '@/api/openapi';
import { DesignIcon } from '@/components/DesignIcon';

const profileTypes = { individual: '개인', couple: '커플', family: '가족' };
const days = {
  mon: '월',
  tue: '화',
  wed: '수',
  thu: '목',
  fri: '금',
  sat: '토',
  sun: '일',
};

export function GuardianDetails({
  guardian,
}: {
  guardian: components['schemas']['Guardian'];
}) {
  return (
    <View style={styles.card}>
      <View style={styles.summary}>
        {guardian.photoUrl === null ? (
          <View
            style={[styles.photo, styles.placeholder]}
            accessible
            accessibilityRole="image"
            accessibilityLabel="기본 프로필 이미지"
          >
            <DesignIcon name="user" size={30} color="#8D6B24" />
          </View>
        ) : (
          <Image
            source={{ uri: guardian.photoUrl }}
            style={styles.photo}
            resizeMode="cover"
            accessible
            accessibilityLabel="프로필 사진"
          />
        )}
        <View style={styles.identity}>
          <Text style={styles.nickname}>{guardian.nickname}</Text>
          <Text style={styles.email}>{guardian.email}</Text>
        </View>
      </View>
      <ProfileFact label="보호자 유형">
        <Text style={styles.value}>{profileTypes[guardian.profileType]}</Text>
      </ProfileFact>
      {guardian.profileType === 'individual' && (
        <ProfileFact label="성별">
          <Text style={styles.value}>
            {guardian.gender === 'female' ? '여성' : '남성'}
          </Text>
        </ProfileFact>
      )}
      <ProfileFact label="메이트 찾기">
        <Text style={styles.value}>
          {guardian.discoveryStatus === 'searching' ? '찾는 중' : '쉬는 중'}
        </Text>
      </ProfileFact>
      <ProfileFact label="주 활동 지역">
        {guardian.activityRegions.length === 0 && (
          <Text style={styles.email}>등록한 지역이 없어요</Text>
        )}
        {guardian.activityRegions.map((region) => (
          <Text key={region.id} style={styles.value}>
            {region.path.map(({ name }) => name).join(' ')}
          </Text>
        ))}
      </ProfileFact>
      <ProfileFact label="활동 가능 시간">
        {guardian.availableTimeSlots.length === 0 && (
          <Text style={styles.email}>등록한 요일과 시간이 없어요</Text>
        )}
        {guardian.availableTimeSlots.map(
          ({ dayOfWeek, startTime, endTime }) => (
            <Text key={`${dayOfWeek}-${startTime}`} style={styles.value}>
              {`${days[dayOfWeek]}요일 ${startTime}–${endTime}`}
            </Text>
          ),
        )}
      </ProfileFact>
    </View>
  );
}

function ProfileFact({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.fact}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.factValues}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFEFB',
    borderWidth: 1,
    borderColor: '#E9E0CD',
    borderRadius: 24,
    padding: 20,
    gap: 8,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingBottom: 12,
  },
  identity: { flex: 1, gap: 4 },
  nickname: { color: '#332E24', fontSize: 24, fontWeight: '700' },
  email: { color: '#6C6457', fontSize: 14 },
  fact: {
    flexDirection: 'row',
    gap: 12,
    borderTopWidth: 1,
    borderColor: '#E9E0CD',
    paddingTop: 12,
    paddingBottom: 4,
  },
  factValues: { flex: 1, gap: 6 },
  photo: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  placeholder: {
    backgroundColor: '#F7EDD0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { width: '38%', color: '#6C6457', fontSize: 14, fontWeight: '600' },
  value: { color: '#332E24', fontSize: 15 },
});
