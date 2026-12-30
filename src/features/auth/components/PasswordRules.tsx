import { StyleSheet, Text, View } from 'react-native';
import { DesignIcon } from '@/components/DesignIcon';
import { FieldMessage } from '@/components/FieldMessage';
import { colors, space, type, weight } from '@/lib/theme';
import {
  hasOddCharacter,
  PASSWORD_INCOMPLETE,
  passwordRules,
} from '../credentials';

/** 비밀번호에 넣을 것. 채운 것부터 진해지고, 빠진 채로 다음을 누르면 빠진 것만 오류 색이다. */
export function PasswordRules({
  password,
  error,
}: {
  password: string;
  error?: string;
}) {
  return (
    <View>
      <View
        accessibilityLabel="비밀번호에 모두 넣어 주세요"
        style={styles.list}
      >
        {passwordRules(password).map(({ key, label, met }) => {
          const missing = Boolean(error) && !met;
          return (
            <View
              key={key}
              accessible
              accessibilityLabel={`${label}, ${met ? '채움' : '빠짐'}`}
              style={styles.rule}
            >
              <DesignIcon
                name="paw-print"
                size={13}
                color={
                  missing ? colors.danger : met ? colors.icon : colors.muted
                }
              />
              <Text
                style={[
                  styles.label,
                  met && styles.met,
                  missing && styles.missing,
                ]}
              >
                {label}
              </Text>
            </View>
          );
        })}
        {hasOddCharacter(password) ? (
          <Text
            accessibilityRole="alert"
            style={[styles.label, styles.missing]}
          >
            특수문자는 !@#$%^&*만 돼요
          </Text>
        ) : null}
      </View>
      {/* 빠진 조건은 위 목록이 색으로 알린다. */}
      <FieldMessage error={error === PASSWORD_INCOMPLETE ? undefined : error} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.m,
    rowGap: space.xs,
    marginTop: space.s,
  },
  rule: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  label: { ...type.label, color: colors.textSub },
  met: { color: colors.text },
  missing: { fontWeight: weight.semibold, color: colors.danger },
});
