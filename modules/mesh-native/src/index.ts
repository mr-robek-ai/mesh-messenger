import { requireOptionalNativeModule } from 'expo-modules-core';

export type NativeMeshEvent =
  | { readonly type: 'peerFound'; readonly endpointId: string; readonly displayName: string }
  | { readonly type: 'peerLost'; readonly endpointId: string }
  | {
      readonly type: 'connectionInitiated';
      readonly endpointId: string;
      readonly displayName: string;
      readonly authenticationDigits: string;
    }
  | { readonly type: 'connectionState'; readonly endpointId: string; readonly state: string }
  | { readonly type: 'textReceived'; readonly endpointId: string; readonly text: string };

interface MeshNativeModuleApi {
  startAdvertising(displayName: string, serviceId: string): Promise<void>;
  stopAdvertising(): Promise<void>;
  startDiscovery(serviceId: string): Promise<void>;
  stopDiscovery(): Promise<void>;
  requestConnection(endpointId: string, displayName: string): Promise<void>;
  acceptConnection(endpointId: string): Promise<void>;
  rejectConnection(endpointId: string): Promise<void>;
  disconnect(endpointId: string): Promise<void>;
  sendText(endpointId: string, text: string): Promise<void>;
}

const nativeModule = requireOptionalNativeModule<MeshNativeModuleApi>('MeshNative');

export function isNativeMeshAvailable(): boolean {
  return nativeModule !== null;
}

export function getNativeMeshModule(): MeshNativeModuleApi {
  if (nativeModule === null) {
    throw new Error(
      'MeshNative is unavailable. Use an Expo development build on a supported device.',
    );
  }
  return nativeModule;
}
