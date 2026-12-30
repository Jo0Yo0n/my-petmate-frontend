import type { TextStyle } from 'react-native';

// 이름과 값은 DESIGN.md의 표와 같다. 화면과 부품은 값을 직접 쓰지 않고 여기서 가져온다.
export const colors = {
  action: '#F8D88A',
  actionPressed: '#EBC873',
  selected: '#FBE7B5',
  myMessage: '#FDF0D0',
  myMessageLine: '#F3E0B4',
  background: '#F8F8F7',
  surface: '#FFFFFF',
  fill: '#F1F0EE',
  placeholder: '#E9E6E1',
  line: '#E3E1DD',
  muted: '#CFCCC6',
  text: '#222120',
  textSub: '#62605C',
  textHint: '#77746E',
  icon: '#3B3935',
  iconPressed: '#22211F',
  danger: '#B3261E',
  dangerPressed: '#8F1D17',
  dangerFill: '#FBEBE9',
  walkTime: '#D3E2C6',
  walkTimeDot: '#66854F',
  artLight: '#DEDAD3',
  artDark: '#A39D93',
  dim: 'rgba(34, 33, 32, 0.36)',
} as const;

function textStyle(
  fontSize: number,
  lineHeight: number,
  fontWeight: TextStyle['fontWeight'],
  letterSpacing = 0,
) {
  return {
    fontSize,
    lineHeight: fontSize * lineHeight,
    fontWeight,
    letterSpacing,
  };
}

// 줄 높이도 시스템 글자 크기를 따라 함께 커진다.
export const type = {
  title: textStyle(28, 1.25, '700', -0.8),
  heading: textStyle(20, 1.25, '700', -0.4),
  body: textStyle(17, 1.35, '400'),
  label: textStyle(15, 1.35, '400'),
  caption: textStyle(13, 1.35, '400'),
  tab: textStyle(11, 1.35, '600'),
  /** 약관처럼 긴 글 */
  document: textStyle(17, 1.6, '400'),
} as const;

export const weight = { semibold: '600', bold: '700' } as const;

export const space = { xxs: 2, xs: 4, s: 8, m: 12, l: 18, xl: 28 } as const;

export const radius = {
  card: 30,
  panel: 24,
  inCard: 21,
  button: 20,
  field: 16,
  inner: 14,
  small: 8,
} as const;

export const size = {
  touch: 44,
  button: 56,
  field: 54,
  icon: 24,
  infoIcon: 26,
  border: 1.5,
  hairline: 1,
  /** 고정한 버튼과 하단 탭 위쪽에서 내용이 흐려지는 높이 */
  fade: 26,
} as const;

/** 스프링은 response(초), 나머지는 걸리는 시간(밀리초)이다. */
export const motion = {
  quick: 0.3,
  move: 0.4,
  fade: 200,
  press: 100,
  pressScale: 0.97,
} as const;
