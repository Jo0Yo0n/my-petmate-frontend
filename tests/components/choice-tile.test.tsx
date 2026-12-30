import { expect, jest, test } from '@jest/globals';
import { useState } from 'react';
import { View } from 'react-native';
import { ChoiceTile } from '@/components/ChoiceTile';
import { hostOf, render, tap } from './touch';

function Pair() {
  const [value, setValue] = useState<string>();
  return (
    <View>
      {['여성', '남성'].map((label) => (
        <ChoiceTile
          key={label}
          label={label}
          role="radio"
          selected={value === label}
          onPress={() => setValue(label)}
        />
      ))}
    </View>
  );
}

test('고른 타일만 선택 상태로 읽힌다', () => {
  const screen = render(<Pair />);
  tap(screen, '여성');
  expect(hostOf(screen, '여성').props.accessibilityState.checked).toBe(true);
  expect(hostOf(screen, '남성').props.accessibilityState.checked).toBe(false);
});

test('꺼진 타일을 눌러도 값이 바뀌지 않는다', () => {
  const onPress = jest.fn();
  const screen = render(
    <ChoiceTile
      label="망원동"
      role="checkbox"
      selected={false}
      disabled
      onPress={onPress}
    />,
  );
  tap(screen, '망원동');
  expect(onPress).not.toHaveBeenCalled();
  expect(hostOf(screen, '망원동').props.accessibilityState.disabled).toBe(true);
});
