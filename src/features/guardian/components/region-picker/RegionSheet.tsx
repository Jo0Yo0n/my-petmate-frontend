import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Region } from '@/api/regions';
import { DesignIcon } from '@/components/DesignIcon';
import type { SelectedRegion } from '@/domain/guardian/types';
import { useRegions } from '../../useRegions';
import { useRegionDraft } from '../../useRegionDraft';

const levels = ['시·도', '시·군·구', '읍·면·동'];

type RegionSheetProps = {
  visible: boolean;
  initial: SelectedRegion[];
  onClose: () => void;
  onConfirm: (value: SelectedRegion[]) => void;
};

/** 시·도 → 시·군·구 → 읍·면·동 순서로 동네를 최대 3곳 고르는 시트 */
export function RegionSheet({
  visible,
  initial,
  onClose,
  onConfirm,
}: RegionSheetProps) {
  const insets = useSafeAreaInsets();
  const { trail, step, parentId, draft, limitError, choose, goToStep } =
    useRegionDraft(initial);
  const regions = useRegions(parentId, visible);

  function renderOptions() {
    if (regions.data) {
      return regions.data.length ? (
        regions.data.map((region) => (
          <RegionOption
            key={region.id}
            region={region}
            selected={draft.some((item) => item.id === region.id)}
            onPress={() => choose(region)}
          />
        ))
      ) : (
        <Text style={styles.hint}>선택할 수 있는 지역이 없어요.</Text>
      );
    }
    if (!regions.isError || regions.isFetching) {
      return <Text style={styles.hint}>지역을 불러오고 있어요.</Text>;
    }
    return (
      <View>
        <Text accessibilityRole="alert" style={styles.error}>
          지역을 불러오지 못했어요.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="다시 시도"
          onPress={() => void regions.refetch()}
          style={styles.option}
        >
          <Text style={styles.optionText}>다시 시도</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="지역 선택 취소"
          onPress={onClose}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) }]}
        >
          <View style={styles.handle} />
          <View style={styles.sheetHeader}>
            <Text accessibilityRole="header" style={styles.title}>
              어디에서 산책하나요?
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="지역 선택 닫기"
              onPress={onClose}
              style={styles.close}
            >
              <DesignIcon name="x" size={22} color="#6C6457" />
            </Pressable>
          </View>
          <Text style={styles.hint}>
            자주 걷는 동네를 최대 3곳 선택해 주세요.
          </Text>
          <View style={styles.steps}>
            {levels.map((name, index) => (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityLabel={`${name} 단계`}
                disabled={index > step}
                onPress={() => goToStep(index)}
                style={[styles.step, index === step && styles.currentStep]}
              >
                <Text
                  style={[
                    styles.stepText,
                    index === step && styles.currentStepText,
                  ]}
                >
                  {trail[index]?.name ?? name}
                </Text>
              </Pressable>
            ))}
          </View>
          <ScrollView
            // 단계가 바뀌면 이전 목록의 스크롤 위치를 버린다.
            key={step}
            style={styles.options}
            contentContainerStyle={styles.optionContent}
          >
            {renderOptions()}
          </ScrollView>
          {limitError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {limitError}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="지역 선택 완료"
            disabled={!draft.length}
            onPress={() => onConfirm(draft)}
            style={[styles.confirm, !draft.length && styles.disabled]}
          >
            <Text style={styles.confirmText}>
              {draft.length
                ? `${draft.length}곳 선택 완료`
                : '동네를 선택해 주세요'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function RegionOption({
  region,
  selected,
  onPress,
}: {
  region: Region;
  selected: boolean;
  onPress: () => void;
}) {
  // 읍·면·동은 고르고, 그 위 단계는 다음 단계로 들어간다.
  const leaf = region.level === 'umd';
  return (
    <Pressable
      accessibilityRole={leaf ? 'checkbox' : 'button'}
      accessibilityLabel={region.name}
      accessibilityState={{ checked: leaf ? selected : undefined }}
      onPress={onPress}
      style={[styles.option, selected && styles.selected]}
    >
      <Text style={[styles.optionText, selected && styles.selectedText]}>
        {region.name}
      </Text>
      <DesignIcon
        name={leaf ? 'check' : 'caret-right'}
        size={20}
        color={selected ? '#8D6B24' : leaf ? '#C9C1B0' : '#6C6457'}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#332E244D',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFEFB',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 10,
    maxHeight: '85%',
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D5CFC3',
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  title: {
    flex: 1,
    color: '#332E24',
    fontSize: 23,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { color: '#6C6457', fontSize: 13, lineHeight: 21 },
  steps: { flexDirection: 'row', gap: 8, marginTop: 24, marginBottom: 16 },
  step: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderColor: '#E4DED0',
  },
  currentStep: { borderColor: '#8D6B24' },
  stepText: { color: '#6C6457', fontSize: 14, lineHeight: 21 },
  currentStepText: { color: '#332E24', fontWeight: '700' },
  options: { flexGrow: 0 },
  optionContent: { gap: 4, paddingBottom: 12 },
  option: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  optionText: { color: '#332E24', fontSize: 16, lineHeight: 24 },
  selected: { backgroundColor: '#F7EDD0' },
  selectedText: { fontWeight: '600' },
  error: { color: '#B42318', fontSize: 13, lineHeight: 21, marginVertical: 8 },
  confirm: {
    minHeight: 54,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
    backgroundColor: '#F2CD70',
    marginTop: 16,
  },
  disabled: { backgroundColor: '#E8E3D8' },
  confirmText: {
    color: '#332E24',
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
  },
});
