import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react-test-renderer';
import { AccessibilityInfo } from 'react-native';
import { Button } from '@/components/Button';
import { ToastProvider, useToast, type ToastKind } from '@/components/Toast';
import { render, tap } from './touch';

function Buttons() {
  const toast = useToast();
  const show = (kind: ToastKind, text: string) => () =>
    toast.show({ kind, text });
  return (
    <>
      <Button label="실패" onPress={show('failed', '저장하지 못했어요')} />
      <Button label="성공" onPress={show('done', '저장했어요')} />
    </>
  );
}

let screen: ReturnType<typeof render>;
const shown = () => JSON.stringify(screen.toJSON());
beforeEach(() => {
  jest.useFakeTimers();
  screen = render(
    <ToastProvider>
      <Buttons />
    </ToastProvider>,
  );
});
afterEach(() => {
  act(() => screen.unmount());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('실패 알림은 바로 읽히고 3초 뒤 사라진다', () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  tap(screen, '실패');
  expect(announce).toHaveBeenCalledWith('저장하지 못했어요');
  act(() => jest.advanceTimersByTime(2900));
  expect(shown()).toContain('저장하지 못했어요');
  act(() => jest.advanceTimersByTime(200));
  expect(shown()).not.toContain('저장하지 못했어요');
});

test('새 알림은 앞의 알림을 바꾸고 제 시간만큼 보인다', () => {
  tap(screen, '실패');
  act(() => jest.advanceTimersByTime(2000));
  tap(screen, '성공');
  expect(shown()).toContain('저장했어요');
  expect(shown()).not.toContain('저장하지 못했어요');
  act(() => jest.advanceTimersByTime(1700));
  expect(shown()).toContain('저장했어요');
  act(() => jest.advanceTimersByTime(200));
  expect(shown()).not.toContain('저장했어요');
});
