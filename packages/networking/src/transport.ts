export type PeerId = string;

export interface TransportCapabilities {
  readonly transport: 'simulated' | 'nearby-connections';
  readonly supportsBytes: boolean;
  readonly supportsFiles: boolean;
  readonly maxBytePayload: number;
  readonly isRealRadio: boolean;
}

export type TransportEvent =
  | { readonly type: 'peer-found'; readonly peerId: PeerId; readonly displayName: string }
  | { readonly type: 'peer-lost'; readonly peerId: PeerId }
  | {
      readonly type: 'connection-state';
      readonly peerId: PeerId;
      readonly state: 'connecting' | 'connected' | 'disconnected';
      readonly reason?: string;
    }
  | { readonly type: 'bytes-received'; readonly peerId: PeerId; readonly data: Uint8Array }
  | { readonly type: 'error'; readonly code: string; readonly message: string };

export type TransportEventHandler = (event: TransportEvent) => void;

export interface PeerTransport {
  readonly localPeerId: PeerId;
  readonly capabilities: TransportCapabilities;
  subscribe(handler: TransportEventHandler): () => void;
  startAdvertising(displayName: string): Promise<void>;
  stopAdvertising(): Promise<void>;
  startDiscovery(): Promise<void>;
  stopDiscovery(): Promise<void>;
  connect(peerId: PeerId): Promise<void>;
  disconnect(peerId: PeerId): Promise<void>;
  sendBytes(peerId: PeerId, data: Uint8Array): Promise<void>;
  shutdown(): Promise<void>;
}
