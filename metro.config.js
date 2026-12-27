const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('metro-config').MetroConfig}
 */
const config = {
  resolver: {
    resolveRequest(context, name, platform) {
      if (platform === 'ios' && name === '@react-native-firebase/crashlytics') {
        return {
          type: 'sourceFile',
          filePath: require.resolve('./helpers/localCrashlytics'),
        };
      }
      return context.resolveRequest(context, name, platform);
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
