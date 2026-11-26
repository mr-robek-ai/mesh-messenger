import { decodePacket, encodePacket, forwardPacket, type MeshPacket } from '@mesh/protocol';
import type { Clock } from '@mesh/testing';

import type { PeerId, PeerTransport, TransportEvent } from './transport';

export interface MeshRouterOptions {
  readonly maxSeenPackets: number;
  readonly maxQueuedPackets: number;
  readonly maxQueuedBytes: number;
  readonly maxConcurrentTransfersPerPeer: number;
  readonly ingressWindowMs: number;
  readonly maxIngressPacketsPerWindow: number;
  readonly maxIngressBytesPerWindow: number;
  readonly maxTrackedIngressPeers: number;
  readonly authenticate: (packet: MeshPacket) => boolean;
}

export interface MeshRouterStats {
  readonly delivered: number;
  readonly forwarded: number;
  readonly duplicatesDropped: number;
  readonly expiredOrHopLimited: number;
  readonly invalidOrUnauthenticated: number;
  readonly transferFailures: number;
  readonly backpressureDropped: number;
  readonly rateLimitedDropped: number;
  readonly queuedPackets: number;
  readonly queuedBytes: number;
}

export type PacketDeliveryHandler = (packet: MeshPacket) => void;

const DEFAULT_MAX_SEEN_PACKETS = 4_096;
const DEFAULT_MAX_QUEUED_PACKETS = 1_024;
const DEFAULT_MAX_QUEUED_BYTES = 8 * 1024 * 1024;
const DEFAULT_MAX_CONCURRENT_TRANSFERS_PER_PEER = 4;
const DEFAULT_INGRESS_WINDOW_MS = 10_000;
const DEFAULT_MAX_INGRESS_PACKETS_PER_WINDOW = 256;
const DEFAULT_MAX_INGRESS_BYTES_PER_WINDOW = 1024 * 1024;
const DEFAULT_MAX_TRACKED_INGRESS_PEERS = 128;

interface QueuedPacket {
  readonly packet: MeshPacket;
  readonly encoded: Uint8Array;
  readonly ingressPeer: PeerId | undefined;
  readonly attemptedPeers: Set<PeerId>;
}

interface IngressWindow {
  readonly startedAt: number;
  readonly packets: number;
  readonly bytes: number;
}

/**
 * Bounded application-level forwarding over any PeerTransport.
 *
 * The caller must supply a production authenticator. This layer deliberately
 * does not interpret ciphertext or invent cryptographic trust from transport
 * endpoint IDs.
 */
export class MeshRouter {
  private readonly connectedPeers = new Set<PeerId>();
  private readonly deliveries = new Set<PacketDeliveryHandler>();
  private readonly seen = new Map<string, number>();
  private readonly queue = new Map<string, QueuedPacket>();
  private readonly inFlightByPeer = new Map<PeerId, number>();
  private readonly ingressByPeer = new Map<PeerId, IngressWindow>();
  private readonly stopTransportSubscription: () => void;
  private readonly options: MeshRouterOptions;
  private queuedBytes = 0;
  private counters = {
    delivered: 0,
    forwarded: 0,
    duplicatesDropped: 0,
    expiredOrHopLimited: 0,
    invalidOrUnauthenticated: 0,
    transferFailures: 0,
    backpressureDropped: 0,
    rateLimitedDropped: 0,
  };

  constructor(
    private readonly transport: PeerTransport,
    private readonly clock: Clock,
    options: Partial<MeshRouterOptions> & Pick<MeshRouterOptions, 'authenticate'>,
  ) {
    const maxSeenPackets = options.maxSeenPackets ?? DEFAULT_MAX_SEEN_PACKETS;
    const maxQueuedPackets = options.maxQueuedPackets ?? DEFAULT_MAX_QUEUED_PACKETS;
    const maxQueuedBytes = options.maxQueuedBytes ?? DEFAULT_MAX_QUEUED_BYTES;
    const maxConcurrentTransfersPerPeer =
      options.maxConcurrentTransfersPerPeer ?? DEFAULT_MAX_CONCURRENT_TRANSFERS_PER_PEER;
    const ingressWindowMs = options.ingressWindowMs ?? DEFAULT_INGRESS_WINDOW_MS;
    const maxIngressPacketsPerWindow =
      options.maxIngressPacketsPerWindow ?? DEFAULT_MAX_INGRESS_PACKETS_PER_WINDOW;
    const maxIngressBytesPerWindow =
      options.maxIngressBytesPerWindow ?? DEFAULT_MAX_INGRESS_BYTES_PER_WINDOW;
    const maxTrackedIngressPeers =
      options.maxTrackedIngressPeers ?? DEFAULT_MAX_TRACKED_INGRESS_PEERS;
    if (!Number.isSafeInteger(maxSeenPackets) || maxSeenPackets < 1) {
      throw new Error('maxSeenPackets must be a positive safe integer');
    }
    if (!Number.isSafeInteger(maxQueuedPackets) || maxQueuedPackets < 1) {
      throw new Error('maxQueuedPackets must be a positive safe integer');
    }
    if (!Number.isSafeInteger(maxQueuedBytes) || maxQueuedBytes < 1) {
      throw new Error('maxQueuedBytes must be a positive safe integer');
    }
    if (!Number.isSafeInteger(maxConcurrentTransfersPerPeer) || maxConcurrentTransfersPerPeer < 1) {
      throw new Error('maxConcurrentTransfersPerPeer must be a positive safe integer');
    }
    for (const [name, value] of [
      ['ingressWindowMs', ingressWindowMs],
      ['maxIngressPacketsPerWindow', maxIngressPacketsPerWindow],
      ['maxIngressBytesPerWindow', maxIngressBytesPerWindow],
      ['maxTrackedIngressPeers', maxTrackedIngressPeers],
    ] as const) {
      if (!Number.isSafeInteger(value) || value < 1) {
        throw new Error(`${name} must be a positive safe integer`);
      }
    }
    this.options = {
      authenticate: options.authenticate,
      maxSeenPackets,
      maxQueuedPackets,
      maxQueuedBytes,
      maxConcurrentTransfersPerPeer,
      ingressWindowMs,
      maxIngressPacketsPerWindow,
      maxIngressBytesPerWindow,
      maxTrackedIngressPeers,
    };
    this.stopTransportSubscription = transport.subscribe((event) =>
      this.handleTransportEvent(event),
    );
  }

  subscribeDeliveries(handler: PacketDeliveryHandler): () => void {
    this.deliveries.add(handler);
    return () => this.deliveries.delete(handler);
  }

  async publish(packet: MeshPacket): Promise<void> {
    if (packet.source !== this.transport.localPeerId) {
      throw new Error('Local packet source must match the local peer ID');
    }
    encodePacket(packet);
    if (!this.options.authenticate(packet)) {
      throw new Error('Local packet did not pass the authentication policy');
    }
    if (packet.expiresAt <= this.clock.now()) throw new Error('Cannot publish an expired packet');

    this.remember(packet);
    if (packet.destination === this.transport.localPeerId) {
      this.deliver(packet);
      return;
    }
    if (!this.enqueue(packet, undefined)) {
      throw new Error('Router queue is full');
    }
    this.flushQueue();
  }

  getStats(): MeshRouterStats {
    return {
      ...this.counters,
      queuedPackets: this.queue.size,
      queuedBytes: this.queuedBytes,
    };
  }

  dispose(): void {
    this.stopTransportSubscription();
    this.connectedPeers.clear();
    this.deliveries.clear();
    this.queue.clear();
    this.inFlightByPeer.clear();
    this.ingressByPeer.clear();
    this.queuedBytes = 0;
  }

  private handleTransportEvent(event: TransportEvent): void {
    if (event.type === 'connection-state') {
      if (event.state === 'connected') {
        this.connectedPeers.add(event.peerId);
        this.flushQueue();
      }
      if (event.state === 'disconnected') {
        this.connectedPeers.delete(event.peerId);
        this.inFlightByPeer.delete(event.peerId);
        for (const queued of this.queue.values()) queued.attemptedPeers.delete(event.peerId);
      }
      return;
    }
    if (event.type !== 'bytes-received') return;
    if (!this.admitIngress(event.peerId, event.data.byteLength)) {
      this.counters.rateLimitedDropped += 1;
      return;
    }

    let packet: MeshPacket;
    try {
      packet = decodePacket(event.data);
    } catch {
      this.counters.invalidOrUnauthenticated += 1;
      return;
    }
    if (!this.options.authenticate(packet)) {
      this.counters.invalidOrUnauthenticated += 1;
      return;
    }

    this.pruneSeen();
    if (this.seen.has(packet.packetId)) {
      this.counters.duplicatesDropped += 1;
      return;
    }
    this.remember(packet);

    if (packet.expiresAt <= this.clock.now()) {
      this.counters.expiredOrHopLimited += 1;
      return;
    }
    if (packet.destination === this.transport.localPeerId) {
      this.deliver(packet);
      return;
    }

    const forwarded = forwardPacket(packet, this.clock.now());
    if (forwarded === null) {
      this.counters.expiredOrHopLimited += 1;
      return;
    }
    if (!this.enqueue(forwarded, event.peerId)) return;
    this.flushQueue();
  }

  private admitIngress(peerId: PeerId, byteLength: number): boolean {
    const now = this.clock.now();
    let window = this.ingressByPeer.get(peerId);
    if (window === undefined || now - window.startedAt >= this.options.ingressWindowMs) {
      if (window !== undefined) this.ingressByPeer.delete(peerId);
      while (this.ingressByPeer.size >= this.options.maxTrackedIngressPeers) {
        const oldestPeer = this.ingressByPeer.keys().next().value as PeerId | undefined;
        if (oldestPeer === undefined) break;
        this.ingressByPeer.delete(oldestPeer);
      }
      window = { startedAt: now, packets: 0, bytes: 0 };
    }
    const nextPackets = window.packets + 1;
    const nextBytes = window.bytes + byteLength;
    this.ingressByPeer.delete(peerId);
    this.ingressByPeer.set(peerId, {
      startedAt: window.startedAt,
      packets: nextPackets,
      bytes: nextBytes,
    });
    return (
      nextPackets <= this.options.maxIngressPacketsPerWindow &&
      nextBytes <= this.options.maxIngressBytesPerWindow
    );
  }

  private enqueue(packet: MeshPacket, ingressPeer: PeerId | undefined): boolean {
    this.pruneQueue();
    if (this.queue.has(packet.packetId)) return true;
    const encoded = encodePacket(packet);
    if (
      this.queue.size >= this.options.maxQueuedPackets ||
      this.queuedBytes + encoded.byteLength > this.options.maxQueuedBytes
    ) {
      this.counters.backpressureDropped += 1;
      return false;
    }
    this.queue.set(packet.packetId, {
      packet,
      encoded,
      ingressPeer,
      attemptedPeers: new Set(),
    });
    this.queuedBytes += encoded.byteLength;
    return true;
  }

  private flushQueue(): void {
    this.pruneQueue();
    for (const peerId of this.connectedPeers) this.flushPeer(peerId);
  }

  private flushPeer(peerId: PeerId): void {
    if (!this.connectedPeers.has(peerId)) return;
    let inFlight = this.inFlightByPeer.get(peerId) ?? 0;
    for (const queued of this.queue.values()) {
      if (inFlight >= this.options.maxConcurrentTransfersPerPeer) break;
      if (queued.ingressPeer === peerId || queued.attemptedPeers.has(peerId)) continue;
      queued.attemptedPeers.add(peerId);
      inFlight += 1;
      this.inFlightByPeer.set(peerId, inFlight);
      void this.sendQueued(peerId, queued);
    }
  }

  private async sendQueued(peerId: PeerId, queued: QueuedPacket): Promise<void> {
    try {
      await this.transport.sendBytes(peerId, queued.encoded);
      this.counters.forwarded += 1;
    } catch {
      queued.attemptedPeers.delete(peerId);
      this.counters.transferFailures += 1;
    } finally {
      const remaining = Math.max(0, (this.inFlightByPeer.get(peerId) ?? 1) - 1);
      if (remaining === 0) this.inFlightByPeer.delete(peerId);
      else this.inFlightByPeer.set(peerId, remaining);
      this.flushPeer(peerId);
    }
  }

  private deliver(packet: MeshPacket): void {
    this.counters.delivered += 1;
    for (const handler of this.deliveries) handler(packet);
  }

  private remember(packet: MeshPacket): void {
    this.pruneSeen();
    while (this.seen.size >= this.options.maxSeenPackets) {
      const oldest = this.seen.keys().next().value as string | undefined;
      if (oldest === undefined) break;
      this.seen.delete(oldest);
    }
    this.seen.set(packet.packetId, packet.expiresAt);
  }

  private pruneSeen(): void {
    const now = this.clock.now();
    for (const [packetId, expiresAt] of this.seen) {
      if (expiresAt <= now) this.seen.delete(packetId);
    }
  }

  private pruneQueue(): void {
    const now = this.clock.now();
    for (const [packetId, queued] of this.queue) {
      if (queued.packet.expiresAt > now) continue;
      this.queue.delete(packetId);
      this.queuedBytes -= queued.encoded.byteLength;
      this.counters.expiredOrHopLimited += 1;
    }
  }
}
