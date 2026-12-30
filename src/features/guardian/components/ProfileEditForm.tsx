import { Stack } from 'expo-router';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Guardian } from '@/api/guardians';
import { Button } from '@/components/Button';
import { AlertDialog, ConfirmDialog } from '@/components/Dialog';
import { FixedFooter } from '@/components/FixedFooter';
import { FormScroll } from '@/components/FormScroll';
import { StepPager } from '@/components/StepPager';
import { TitleHeader } from '@/components/TitleHeader';
import { colors, space } from '@/lib/theme';
import { useProfileEdit, type EditPart } from '../useProfileEdit';
import { ProfileEditFields } from './ProfileEditFields';
import { RegionPicker } from './region-picker/RegionPicker';
import { WalkTimePicker } from './WalkTimePicker';

const parts: EditPart[] = ['form', 'regions', 'slots'];

/** 내 정보 수정 폼. 서버 값을 받은 뒤에만 그린다. */
export function ProfileEditForm({
  guardian,
  startSearching,
}: {
  guardian: Guardian;
  startSearching: boolean;
}) {
  const edit = useProfileEdit(guardian, startSearching);
  const { form, update, part, isSubmitting } = edit;
  const { activity } = form;
  const isForm = part === 'form';

  function renderPart(shown: EditPart) {
    if (shown === 'form')
      return (
        <FormScroll attempt={edit.attempt}>
          <ProfileEditFields {...edit} />
        </FormScroll>
      );
    if (shown === 'regions')
      return (
        <FormScroll title="어느 동네에서 산책하나요?" attempt={0}>
          <RegionPicker
            value={activity.regions}
            onChange={(regions) =>
              update({ activity: { ...activity, regions } })
            }
          />
        </FormScroll>
      );
    return (
      <FormScroll title="언제 산책하나요?" attempt={0}>
        <WalkTimePicker
          value={activity.slots}
          onChange={(slots) => update({ activity: { ...activity, slots } })}
        />
      </FormScroll>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <Stack.Screen options={{ gestureEnabled: edit.canSwipeBack }} />
      <TitleHeader
        title={isForm ? '내 정보 수정' : undefined}
        onBack={edit.back}
      />
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <StepPager step={parts.indexOf(part)}>
          {(shown) => renderPart(parts[shown])}
        </StepPager>
        <FixedFooter>
          {isForm ? (
            <View style={styles.buttons}>
              <View style={styles.cancel}>
                <Button
                  label="취소"
                  kind="secondary"
                  disabled={isSubmitting}
                  onPress={edit.back}
                />
              </View>
              <View style={styles.save}>
                <Button
                  label="저장"
                  busyLabel={isSubmitting ? '저장하는 중' : undefined}
                  onPress={edit.submit}
                />
              </View>
            </View>
          ) : (
            <Button label="완료" onPress={edit.back} />
          )}
        </FixedFooter>
      </KeyboardAvoidingView>
      <ConfirmDialog
        {...edit.leaveDialog}
        title="저장하지 않고 나갈까요?"
        text="고친 내용이 사라져요."
        confirmLabel="나가기"
      />
      <AlertDialog
        {...edit.conflictDialog}
        title="성별이 이미 저장되어 있어요"
        label="확인"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  buttons: { flexDirection: 'row', gap: space.s },
  cancel: { flex: 1 },
  save: { flex: 2 },
});
