import { test, expect } from '@jest/globals';
import { useState } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import { TextField } from '@/components/TextField';
import { render, tap } from '../components/touch';

function ControlledField() {
  const [value, setValue] = useState('');
  return (
    <TextField
      label="닉네임"
      placeholder="닉네임 입력"
      value={value}
      onChangeText={setValue}
    />
  );
}

test('입력·삭제에 따라 안내를 숨기고 다시 표시하며 접근성 label을 유지한다', () => {
  let screen: ReactTestRenderer;
  act(() => {
    screen = create(<ControlledField />);
  });
  const placeholderVisible = () =>
    screen.root
      .findAllByType(Text)
      .some((node) => node.props.children === '닉네임 입력');
  const field = () => screen.root.findByType(TextInput);
  expect(placeholderVisible()).toBe(true);
  expect(field().props.accessibilityLabel).toBe('닉네임');
  expect(field().props.accessibilityHint).toBe('닉네임 입력');
  act(() => field().props.onChangeText('산책친구'));
  expect(placeholderVisible()).toBe(false);
  expect(field().props.value).toBe('산책친구');
  act(() => field().props.onChangeText(''));
  expect(placeholderVisible()).toBe(true);
  act(() => screen.unmount());
});

test('defaultValue로 시작하는 입력도 비우면 안내를 표시한다', () => {
  let screen: ReactTestRenderer;
  act(() => {
    screen = create(
      <TextField
        label="닉네임"
        placeholder="닉네임 입력"
        defaultValue="산책친구"
      />,
    );
  });
  const placeholderVisible = () =>
    screen.root
      .findAllByType(Text)
      .some((node) => node.props.children === '닉네임 입력');
  expect(placeholderVisible()).toBe(false);
  act(() => screen.root.findByType(TextInput).props.onChangeText(''));
  expect(placeholderVisible()).toBe(true);
  act(() => screen.unmount());
});

test('눈 모양 버튼을 누르면 비밀번호가 보이고 다시 누르면 가린다', () => {
  const screen = render(<TextField label="비밀번호" secureTextEntry />);
  const hidden = () => screen.root.findByType(TextInput).props.secureTextEntry;
  expect(hidden()).toBe(true);
  tap(screen, '비밀번호 보기');
  expect(hidden()).toBe(false);
  tap(screen, '비밀번호 가리기');
  expect(hidden()).toBe(true);
  act(() => screen.unmount());
});

test('도움말은 늘 보이고, 오류가 생기면 그 자리에 오류를 보여 준다', () => {
  const shown = (error?: string) => {
    const screen = render(
      <TextField label="닉네임" help="2~20자" error={error} />,
    );
    return JSON.stringify(screen.toJSON());
  };
  expect(shown()).toContain('2~20자');
  expect(shown('닉네임을 입력해 주세요.')).not.toContain('2~20자"');
  expect(shown('닉네임을 입력해 주세요.')).toContain('닉네임을 입력해 주세요.');
});
