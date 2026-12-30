import { expect, jest, test } from '@jest/globals';
import { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { StepPager } from '@/components/StepPager';
import { render } from './touch';

jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated'),
  __esModule: true,
  useReducedMotion: jest.fn(() => true),
}));

const pager = (step: number) => (
  <StepPager step={step}>
    {(shown) => <Text>{`${shown}단계 내용`}</Text>}
  </StepPager>
);
const shown = (screen: ReturnType<typeof render>) =>
  JSON.stringify(screen.toJSON());

test('동작 줄이기를 켜면 앞 단계를 바로 치운다', () => {
  const screen = render(pager(1));
  act(() => screen.update(pager(2)));
  expect(shown(screen)).toContain('2단계 내용');
  expect(shown(screen)).not.toContain('1단계 내용');
  act(() => screen.unmount());
});

test('옮기는 동안만 앞 단계를 함께 두고 화면 읽기에서는 뺀다', () => {
  jest.mocked(useReducedMotion).mockReturnValue(false);
  jest.useFakeTimers();
  const screen = render(pager(1));
  act(() => screen.update(pager(2)));
  expect(shown(screen)).toContain('1단계 내용');
  const leaving = screen.root.findAll(
    (node) =>
      typeof node.type === 'string' && node.props.accessibilityElementsHidden,
  );
  expect(leaving).toHaveLength(1);
  act(() => jest.advanceTimersByTime(600));
  expect(shown(screen)).not.toContain('1단계 내용');
  expect(shown(screen)).toContain('2단계 내용');
  act(() => screen.unmount());
  jest.useRealTimers();
});
