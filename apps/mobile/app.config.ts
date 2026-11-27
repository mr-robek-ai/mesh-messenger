import type { ExpoConfig } from 'expo/config';

const appName = process.env.EXPO_PUBLIC_APP_NAME ?? 'Mesh Messenger';

const config: ExpoConfig = {
  name: appName,
  slug: 'mesh-messenger',
  scheme: 'meshmsg',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  plugins: ['expo-router', 'expo-secure-store'],
  experiments: { typedRoutes: true },
  android: {
    package: 'dev.meshmessenger.mobile',
  },
  ios: {
    bundleIdentifier: 'dev.meshmessenger.mobile',
    supportsTablet: true,
  },
};

export default config;
