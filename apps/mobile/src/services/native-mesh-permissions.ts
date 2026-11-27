import type { MeshNativeModuleApi, NativeMeshPermissionStatus } from '@mesh/mesh-native';
import { PermissionsAndroid, Platform, type Permission } from 'react-native';

export async function requestNativeMeshPermissions(
  module: MeshNativeModuleApi,
): Promise<NativeMeshPermissionStatus> {
  const current = module.getPermissionStatus();
  if (Platform.OS !== 'android' || current.granted || current.missing.length === 0) {
    return current;
  }

  await PermissionsAndroid.requestMultiple([...current.missing] as Permission[]);
  return module.getPermissionStatus();
}
