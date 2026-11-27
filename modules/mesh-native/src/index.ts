import { type EventSubscription, requireOptionalNativeModule } from 'expo-modules-core';

export { normalizeNativeMeshError, type NativeMeshFailure } from './errors';

export type NativeMeshPlatformStatus =
  | 'experimental-nearby-connections'
  | 'unsupported-not-implemented';

export interface NativeMeshPermissionStatus {
  readonly granted: boolean;
  readonly required: readonly string[];
  readonly missing: readonly string[];
}

export type NativeMlsSelfTestStatus =
  | 'not-packaged'
  | 'passed'
  | 'protocol-error'
  | 'panic'
  | 'abi-mismatch'
  | 'native-error';

export interface NativeMlsSpikeStatus {
  readonly experimental: true;
  readonly libraryAvailable: boolean;
  readonly abiVersion?: number;
  readonly selfTest: NativeMlsSelfTestStatus;
}

export type NativeMeshEvent =
  | { readonly type: 'peerFound'; readonly endpointId: string; readonly displayName: string }
  | { readonly type: 'peerLost'; readonly endpointId: string }
  | {
      readonly type: 'connectionInitiated';
      readonly endpointId: string;
      readonly displayName: string;
      readonly authenticationDigits: string;
    }
  | {
      readonly type: 'connectionState';
      readonly endpointId: string;
      readonly state: 'connected' | 'disconnected' | 'failed';
      readonly statusCode?: number;
    }
  | { readonly type: 'textReceived'; readonly endpointId: string; readonly text: string };

export interface NativeTransferUpdate {
  readonly endpointId: string;
  readonly payloadId: string;
  readonly status: number;
  readonly bytesTransferred: number;
  readonly totalBytes: number;
}

export interface MeshNativeModuleApi {
  addListener(
    eventName: 'onMeshEvent',
    listener: (event: NativeMeshEvent) => void,
  ): EventSubscription;
  addListener(
    eventName: 'onTransferUpdate',
    listener: (event: NativeTransferUpdate) => void,
  ): EventSubscription;
  platformStatus(): NativeMeshPlatformStatus;
  getPermissionStatus(): NativeMeshPermissionStatus;
  getMlsSpikeStatus(): Promise<NativeMlsSpikeStatus>;
  startAdvertising(displayName: string, serviceId: string): Promise<void>;
  stopAdvertising(): Promise<void>;
  startDiscovery(serviceId: string): Promise<void>;
  stopDiscovery(): Promise<void>;
  stopAll(): Promise<void>;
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
