import { expect, jest, test } from '@jest/globals';
import { act } from 'react-test-renderer';
import { AlertDialog, ConfirmDialog } from '@/components/Dialog';
import { hostOf, pressTestId, render, tap } from './touch';

const confirmProps = {
  visible: true,
  title: '로그아웃할까요?',
  text: '언제든 다시 로그인할 수 있어요.',
  confirmLabel: '로그아웃',
  busyLabel: '로그아웃하는 중',
  kind: 'dark' as const,
};

test('확인 창의 바깥을 누르면 취소한 것과 같다', () => {
  const onCancel = jest.fn();
  const onConfirm = jest.fn();
  const screen = render(
    <ConfirmDialog
      {...confirmProps}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />,
  );
  pressTestId(screen, 'dialog-outside');
  expect(onCancel).toHaveBeenCalledTimes(1);
  tap(screen, '취소');
  expect(onCancel).toHaveBeenCalledTimes(2);
  expect(onConfirm).not.toHaveBeenCalled();
});

test('요청 중에는 바깥을 눌러도 닫히지 않고 하고 있는 일을 읽어 준다', () => {
  const onCancel = jest.fn();
  const screen = render(
    <ConfirmDialog
      {...confirmProps}
      busy
      onCancel={onCancel}
      onConfirm={jest.fn()}
    />,
  );
  pressTestId(screen, 'dialog-outside');
  tap(screen, '취소');
  expect(onCancel).not.toHaveBeenCalled();
  expect(hostOf(screen, '로그아웃하는 중').props.accessibilityState.busy).toBe(
    true,
  );
});

test('요청이 실패하면 창 안에서 알린다', () => {
  const screen = render(
    <ConfirmDialog
      {...confirmProps}
      error="탈퇴하지 못했어요. 다시 눌러 주세요."
      onCancel={jest.fn()}
      onConfirm={jest.fn()}
    />,
  );
  expect(JSON.stringify(screen.toJSON())).toContain('탈퇴하지 못했어요');
});

test('알림 창은 바깥이 아니라 버튼을 눌러야 닫힌다', () => {
  const onPress = jest.fn();
  const screen = render(
    <AlertDialog
      visible
      title="다시 로그인해 주세요"
      text="로그인이 풀렸어요."
      label="로그인하기"
      onPress={onPress}
    />,
  );
  pressTestId(screen, 'dialog-outside');
  expect(onPress).not.toHaveBeenCalled();
  tap(screen, '로그인하기');
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('닫힌 창은 서서히 사라진 뒤 화면에서 없어진다', () => {
  jest.useFakeTimers();
  const element = (visible: boolean) => (
    <ConfirmDialog
      {...confirmProps}
      visible={visible}
      onCancel={jest.fn()}
      onConfirm={jest.fn()}
    />
  );
  const screen = render(element(true));
  act(() => screen.update(element(false)));
  act(() => jest.advanceTimersByTime(300));
  expect(screen.toJSON()).toBeNull();
  jest.useRealTimers();
});
