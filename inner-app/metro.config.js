// metro.config.js
const path = require('path');

const {
  getSentryExpoConfig
} = require("@sentry/react-native/metro");

const projectRoot = __dirname;
const config = getSentryExpoConfig(projectRoot);

// Enable SVG support via react-native-svg-transformer
config.transformer = {
  ...config.transformer,
  babelTransformerPath: require.resolve('react-native-svg-transformer'),
};

// Add .md to assetExts and make sure .svg is handled by sourceExts
const { assetExts, sourceExts, resolveRequest } = config.resolver;
const reactNativeRoot = path.join(projectRoot, 'node_modules', 'react-native');
config.resolver = {
  ...config.resolver,
  assetExts: [...assetExts.filter(ext => ext !== 'svg'), 'md'],
  sourceExts: [...sourceExts, 'svg'],

  // React Native pins its own nested virtualized-lists. Keep resolution inside
  // this checkout while allowing its matching version on a clean npm install.
  disableHierarchicalLookup: true,
  nodeModulesPaths: [path.resolve(projectRoot, 'node_modules')],
  resolveRequest(context, request, platform) {
    if (request === '@react-native/virtualized-lists' &&
        context.originModulePath.startsWith(reactNativeRoot + path.sep)) {
      context = {
        ...context,
        nodeModulesPaths: [path.join(reactNativeRoot, 'node_modules'), ...context.nodeModulesPaths],
      };
    }
    return (resolveRequest ?? context.resolveRequest)(context, request, platform);
  },

  // Metro accepts a plain list of patterns; the old exclusionList deep import is gone in Metro 0.83.
  blockList: [
    /\/\.claude\/.*/,
    /\/\.claude-worktrees\/.*/,
    /\/node_modules_old\/.*/,
    /\/ios\/Pods\/.*/,
    /\/ios\/build\/.*/,
    /\/android\/.*/,
  ],
};

// Select only one set of assets at bundle time. A runtime switch bundles both.
if (process.env.EXPO_PUBLIC_INNER_LAB === '1' || process.env.EXPO_PUBLIC_PROCEDURAL_ORBS === '1') {
  const resolve = config.resolver.resolveRequest;
  const variants = new Map([
    ['../assets/splash_ios.png', '../assets/lab-orbs/splash-backup.png'],
    ...['orb-enhanced', 'guardian_orb', 'inner_flame_orb', 'final-frame'].map(name => [
      '../assets/images/' + name + '.png', '../assets/lab-orbs/' + name + '.webp',
    ]),
  ]);
  config.resolver.resolveRequest = (context, request, platform) => {
    const labScreen = platform === 'android' && path.dirname(context.originModulePath) === path.join(projectRoot, 'screens');
    const target = labScreen ? (variants.get(request) ?? request) : request;
    return (resolve ?? context.resolveRequest)(context, target, platform);
  };
}

module.exports = config;