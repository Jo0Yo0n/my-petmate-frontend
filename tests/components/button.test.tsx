import { expect, jest, test } from '@jest/globals';
import { Button } from '@/components/Button';
import { hostOf, render, tap } from './touch';

test('누르면 한 번 실행한다', () => {
  const onPress = jest.fn();
  const screen = render(<Button label="저장" onPress={onPress} />);
  tap(screen, '저장');
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('진행 중인 버튼은 눌리지 않고 하고 있는 일을 읽어 준다', () => {
  const onPress = jest.fn();
  const screen = render(
    <Button label="저장" busyLabel="저장하는 중" onPress={onPress} />,
  );
  tap(screen, '저장하는 중');
  expect(onPress).not.toHaveBeenCalled();
  expect(hostOf(screen, '저장하는 중').props.accessibilityState.busy).toBe(
    true,
  );
});
