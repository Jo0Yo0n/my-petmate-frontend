// 움직임이 끝나기를 기다리지 않도록 동작 줄이기를 켠 것과 같은 길로 테스트한다.
global._REANIMATED_IS_REDUCED_MOTION = true;
const warn = console.warn;
console.warn = (...args) => {
  if (!String(args[0]).includes('Reduced motion setting is enabled'))
    warn(...args);
};
require('react-native-gesture-handler/jestSetup');
jest.mock('react-native-worklets', () =>
  require('react-native-worklets/src/mock'),
);
