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
    permissions: [
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.BLUETOOTH_ADVERTISE',
      'android.permission.BLUETOOTH_CONNECT',
      'android.permission.BLUETOOTH_SCAN',
      'android.permission.NEARBY_WIFI_DEVICES',
    ],
  },
  ios: {
    bundleIdentifier: 'dev.meshmessenger.mobile',
    supportsTablet: true,
  },
};

export default config;
