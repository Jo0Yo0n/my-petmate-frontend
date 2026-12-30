import { afterEach, expect, jest, test } from '@jest/globals';
import { act } from 'react-test-renderer';
import { AccessibilityInfo } from 'react-native';
import { Bone, BoneGroup } from '@/components/Bone';
import { StatePanel } from '@/components/StatePanel';
import { hostOf, render, tap } from './touch';

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('불러오지 못하면 바로 읽어 주고 다시 시도할 수 있다', () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  const retry = jest.fn();
  const screen = render(
    <StatePanel
      picture="lost"
      title="불러오지 못했어요"
      text="잠시 뒤에 다시 시도해 주세요."
      action={{ label: '다시 시도', onPress: retry }}
    />,
  );
  expect(announce).toHaveBeenCalledWith('불러오지 못했어요');
  tap(screen, '다시 시도');
  expect(retry).toHaveBeenCalledTimes(1);
});

test('빈 면은 0.3초가 지나야 나타나고 묶음을 한 번만 읽는다', () => {
  jest.useFakeTimers();
  const screen = render(
    <BoneGroup>
      <Bone width={100} height={20} />
      <Bone width={60} height={20} />
    </BoneGroup>,
  );
  expect(() => hostOf(screen, '불러오는 중')).toThrow();
  act(() => jest.advanceTimersByTime(300));
  expect(hostOf(screen, '불러오는 중').props.accessible).toBe(true);
  act(() => screen.unmount());
});
