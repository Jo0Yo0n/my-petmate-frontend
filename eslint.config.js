const fs = require('node:fs');
const path = require('node:path');
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// 계층 규칙은 docs/code-structure.md를 따른다.
const features = fs
  .readdirSync(path.join(__dirname, 'src/features'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const sharedLayers = ['session', 'domain', 'components', 'hooks', 'lib', 'api'];
const reactLayers = ['components', 'hooks', 'session', 'lib'];
const src = (layer) => `./src/${layer}`;

const layerZones = [
  // 기능은 다른 기능을 import하지 않는다. 여러 기능을 조립하는 곳은 page(app)다.
  ...features.map((feature) => ({
    target: src(`features/${feature}`),
    from: src('features'),
    except: [`./${feature}`],
    message: '기능은 다른 기능을 import하지 않아요. 공용 층으로 옮기거나 page에서 조립해요.',
  })),
  {
    target: src('features'),
    from: src('app'),
    message: '기능은 page(app)를 import하지 않아요.',
  },
  {
    target: sharedLayers.map(src),
    from: [src('features'), src('app')],
    message: '공용 층은 기능과 page를 import하지 않아요.',
  },
  {
    target: [src('domain'), src('api')],
    from: reactLayers.map(src),
    message: 'domain과 api는 React 층을 import하지 않아요.',
  },
];

module.exports = defineConfig([
  expoConfig,
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'import/no-restricted-paths': ['error', { zones: layerZones }],
    },
  },
]);
