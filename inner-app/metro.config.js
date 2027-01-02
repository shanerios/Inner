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
const { assetExts, sourceExts } = config.resolver;
config.resolver = {
  ...config.resolver,
  assetExts: [...assetExts.filter(ext => ext !== 'svg'), 'md'],
  sourceExts: [...sourceExts, 'svg'],

  // Prevent Metro from walking up and picking up node_modules from other folders/worktrees
  disableHierarchicalLookup: true,
  nodeModulesPaths: [path.resolve(projectRoot, 'node_modules')],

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