import { expect, jest, test } from '@jest/globals';
import { Text } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { pressTestId, render, tap } from './touch';

test('시트를 닫으면 onClose를 한 번만 부른다', () => {
  const onClose = jest.fn();
  const screen = render(
    <Sheet title="산책할 수 있는 시간" visible onClose={onClose}>
      <Text>내용</Text>
    </Sheet>,
  );
  tap(screen, '닫기');
  pressTestId(screen, 'sheet-outside');
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('열리지 않은 시트는 내용을 그리지 않는다', () => {
  const screen = render(
    <Sheet title="산책할 수 있는 시간" visible={false} onClose={jest.fn()}>
      <Text>내용</Text>
    </Sheet>,
  );
  expect(screen.toJSON()).toBeNull();
});
