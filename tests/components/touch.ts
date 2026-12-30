// 화면에 실제로 붙는 호스트 뷰를 눌러 본다. 꺼진 부품은 눌러도 콜백이 불리지 않는다.
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

export function hostOf(screen: ReactTestRenderer, label: string) {
  const host = screen.root.findAll(
    (node) =>
      typeof node.type === 'string' && node.props.accessibilityLabel === label,
  )[0];
  if (!host) throw new Error(`화면에 없음: ${label}`);
  return host;
}

export function tap(screen: ReactTestRenderer, label: string) {
  const host = hostOf(screen, label);
  act(() => host.props.onClick({ nativeEvent: {} }));
}

export function render(element: React.ReactElement) {
  let screen!: ReactTestRenderer;
  act(() => {
    screen = create(element);
  });
  return screen;
}

/** 읽어 줄 이름이 없는 곳(창과 시트의 바깥)을 누른다. */
export function pressTestId(screen: ReactTestRenderer, testID: string) {
  const host = screen.root.findAll(
    (node) => typeof node.type === 'string' && node.props.testID === testID,
  )[0];
  if (!host) throw new Error(`화면에 없음: ${testID}`);
  act(() => host.props.onClick({ nativeEvent: {} }));
}
