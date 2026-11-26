import type { Clock } from '@mesh/testing';

import type {
  PeerId,
  PeerTransport,
  TransportCapabilities,
  TransportEvent,
  TransportEventHandler,
} from './transport';

interface NodeState {
  readonly peerId: PeerId;
  readonly handlers: Set<TransportEventHandler>;
  advertisingName: string | undefined;
  discovering: boolean;
}

function edgeKey(left: PeerId, right: PeerId): string {
  return [left, right].sort().join('\u0000');
}

export interface SimulatedNetworkOptions {
  readonly latencyMs?: number;
  readonly duplicateCount?: number;
  readonly shouldDrop?: (delivery: SimulatedDelivery) => boolean;
  readonly additionalDelayMs?: (delivery: SimulatedDelivery) => number;
}

export interface SimulatedDelivery {
  readonly from: PeerId;
  readonly to: PeerId;
  readonly ordinal: number;
  readonly duplicateIndex: number;
  readonly byteLength: number;
}

export class SimulatedNetwork {
  private readonly nodes = new Map<PeerId, NodeState>();
  private readonly links = new Set<string>();
  private readonly connections = new Set<string>();
  private readonly latencyMs: number;
  private readonly duplicateCount: number;
  private readonly shouldDrop: (delivery: SimulatedDelivery) => boolean;
  private readonly additionalDelayMs: (delivery: SimulatedDelivery) => number;
  private nextDeliveryOrdinal = 0;

  constructor(
    private readonly clock: Clock,
    options: SimulatedNetworkOptions = {},
  ) {
    this.latencyMs = options.latencyMs ?? 10;
    this.duplicateCount = options.duplicateCount ?? 1;
    this.shouldDrop = options.shouldDrop ?? (() => false);
    this.additionalDelayMs = options.additionalDelayMs ?? (() => 0);
    if (this.latencyMs < 0 || this.duplicateCount < 1) throw new Error('Invalid network options');
  }

  createTransport(peerId: PeerId): SimulatedTransport {
    if (this.nodes.has(peerId) || peerId.length === 0) throw new Error('Peer ID must be unique');
    this.nodes.set(peerId, {
      peerId,
      handlers: new Set(),
      advertisingName: undefined,
      discovering: false,
    });
    return new SimulatedTransport(peerId, this);
  }

  setLink(left: PeerId, right: PeerId, available: boolean): void {
    this.requireNode(left);
    this.requireNode(right);
    const key = edgeKey(left, right);
    if (available) {
      this.links.add(key);
      this.emitDiscovery(left, right);
      this.emitDiscovery(right, left);
      return;
    }

    this.links.delete(key);
    if (this.connections.delete(key)) {
      this.emit(left, {
        type: 'connection-state',
        peerId: right,
        state: 'disconnected',
        reason: 'link-lost',
      });
      this.emit(right, {
        type: 'connection-state',
        peerId: left,
        state: 'disconnected',
        reason: 'link-lost',
      });
    }
    this.emit(left, { type: 'peer-lost', peerId: right });
    this.emit(right, { type: 'peer-lost', peerId: left });
  }

  subscribe(peerId: PeerId, handler: TransportEventHandler): () => void {
    const node = this.requireNode(peerId);
    node.handlers.add(handler);
    return () => node.handlers.delete(handler);
  }

  advertise(peerId: PeerId, displayName: string | undefined): void {
    const node = this.requireNode(peerId);
    node.advertisingName = displayName;
    if (displayName !== undefined) {
      for (const other of this.nodes.keys()) this.emitDiscovery(other, peerId);
    }
  }

  discover(peerId: PeerId, enabled: boolean): void {
    const node = this.requireNode(peerId);
    node.discovering = enabled;
    if (enabled) for (const other of this.nodes.keys()) this.emitDiscovery(peerId, other);
  }

  connect(from: PeerId, to: PeerId): void {
    const target = this.requireNode(to);
    this.requireNode(from);
    if (!this.links.has(edgeKey(from, to))) throw new Error('Peer is not reachable');
    if (target.advertisingName === undefined) throw new Error('Peer is not advertising');
    this.emit(from, { type: 'connection-state', peerId: to, state: 'connecting' });
    this.emit(to, { type: 'connection-state', peerId: from, state: 'connecting' });
    this.clock.schedule(this.latencyMs, () => {
      this.connections.add(edgeKey(from, to));
      this.emit(from, { type: 'connection-state', peerId: to, state: 'connected' });
      this.emit(to, { type: 'connection-state', peerId: from, state: 'connected' });
    });
  }

  disconnect(left: PeerId, right: PeerId, reason = 'local-request'): void {
    if (!this.connections.delete(edgeKey(left, right))) return;
    this.emit(left, { type: 'connection-state', peerId: right, state: 'disconnected', reason });
    this.emit(right, { type: 'connection-state', peerId: left, state: 'disconnected', reason });
  }

  send(from: PeerId, to: PeerId, data: Uint8Array): void {
    if (!this.connections.has(edgeKey(from, to))) throw new Error('Peer is not connected');
    if (data.byteLength === 0 || data.byteLength > 32 * 1024)
      throw new Error('Invalid byte payload size');
    const ordinal = this.nextDeliveryOrdinal++;
    for (let copy = 0; copy < this.duplicateCount; copy += 1) {
      const delivery: SimulatedDelivery = {
        from,
        to,
        ordinal,
        duplicateIndex: copy,
        byteLength: data.byteLength,
      };
      if (this.shouldDrop(delivery)) continue;
      const additionalDelay = this.additionalDelayMs(delivery);
      if (!Number.isFinite(additionalDelay) || additionalDelay < 0) {
        throw new Error('Fault delay must be a non-negative finite number');
      }
      const cloned = data.slice();
      this.clock.schedule(this.latencyMs + copy + additionalDelay, () => {
        if (this.connections.has(edgeKey(from, to))) {
          this.emit(to, { type: 'bytes-received', peerId: from, data: cloned });
        }
      });
    }
  }

  remove(peerId: PeerId): void {
    const node = this.requireNode(peerId);
    for (const other of this.nodes.keys()) {
      if (other !== peerId) this.disconnect(peerId, other, 'peer-shutdown');
    }
    node.handlers.clear();
    this.nodes.delete(peerId);
  }

  private emitDiscovery(observerId: PeerId, advertisedId: PeerId): void {
    if (observerId === advertisedId || !this.links.has(edgeKey(observerId, advertisedId))) return;
    const observer = this.nodes.get(observerId);
    const advertised = this.nodes.get(advertisedId);
    if (observer?.discovering !== true || advertised?.advertisingName === undefined) return;
    this.emit(observerId, {
      type: 'peer-found',
      peerId: advertisedId,
      displayName: advertised.advertisingName,
    });
  }

  private emit(peerId: PeerId, event: TransportEvent): void {
    for (const handler of this.requireNode(peerId).handlers) handler(event);
  }

  private requireNode(peerId: PeerId): NodeState {
    const node = this.nodes.get(peerId);
    if (node === undefined) throw new Error(`Unknown peer: ${peerId}`);
    return node;
  }
}

export class SimulatedTransport implements PeerTransport {
  readonly capabilities: TransportCapabilities = {
    transport: 'simulated',
    supportsBytes: true,
    supportsFiles: false,
    maxBytePayload: 32 * 1024,
    isRealRadio: false,
  };

  constructor(
    readonly localPeerId: PeerId,
    private readonly network: SimulatedNetwork,
  ) {}

  subscribe(handler: TransportEventHandler): () => void {
    return this.network.subscribe(this.localPeerId, handler);
  }
  async startAdvertising(displayName: string): Promise<void> {
    if (displayName.trim().length === 0) throw new Error('Display name is required');
    this.network.advertise(this.localPeerId, displayName);
  }
  async stopAdvertising(): Promise<void> {
    this.network.advertise(this.localPeerId, undefined);
  }
  async startDiscovery(): Promise<void> {
    this.network.discover(this.localPeerId, true);
  }
  async stopDiscovery(): Promise<void> {
    this.network.discover(this.localPeerId, false);
  }
  async connect(peerId: PeerId): Promise<void> {
    this.network.connect(this.localPeerId, peerId);
  }
  async disconnect(peerId: PeerId): Promise<void> {
    this.network.disconnect(this.localPeerId, peerId);
  }
  async sendBytes(peerId: PeerId, data: Uint8Array): Promise<void> {
    this.network.send(this.localPeerId, peerId, data);
  }
  async shutdown(): Promise<void> {
    this.network.remove(this.localPeerId);
  }
}
