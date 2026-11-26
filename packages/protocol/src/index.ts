export * from './attachment';
export * from './message';
export * from './sync';

export const PROTOCOL_VERSION = 1 as const;
export const MAX_CONTROL_PACKET_BYTES = 32 * 1024;
export const MAX_HOP_LIMIT = 8;

export type PacketKind = 'diagnostic.text' | 'delivery.ack';

export interface MeshPacket {
  readonly version: typeof PROTOCOL_VERSION;
  readonly packetId: string;
  readonly kind: PacketKind;
  readonly source: string;
  readonly destination: string;
  readonly createdAt: number;
  readonly expiresAt: number;
  readonly hopLimit: number;
  readonly hopsTaken: number;
  readonly body: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function boundedString(value: unknown, field: string, max: number): string {
  if (typeof value !== 'string' || value.length < 1 || value.length > max) {
    throw new Error(`Invalid ${field}`);
  }
  return value;
}

function finiteInteger(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw new Error(`Invalid ${field}`);
  }
  return value;
}

export function decodePacket(encoded: Uint8Array): MeshPacket {
  if (encoded.byteLength === 0 || encoded.byteLength > MAX_CONTROL_PACKET_BYTES) {
    throw new Error('Control packet size is outside allowed bounds');
  }

  let input: unknown;
  try {
    input = JSON.parse(new TextDecoder().decode(encoded)) as unknown;
  } catch {
    throw new Error('Control packet is not valid JSON');
  }
  if (!isRecord(input)) throw new Error('Control packet must be an object');

  const version = finiteInteger(input.version, 'version');
  if (version !== PROTOCOL_VERSION) throw new Error('Unsupported protocol version');
  const kind = boundedString(input.kind, 'kind', 64);
  if (kind !== 'diagnostic.text' && kind !== 'delivery.ack') {
    throw new Error('Unsupported packet kind');
  }
  const createdAt = finiteInteger(input.createdAt, 'createdAt');
  const expiresAt = finiteInteger(input.expiresAt, 'expiresAt');
  if (expiresAt <= createdAt) throw new Error('Packet must expire after creation');
  const hopLimit = finiteInteger(input.hopLimit, 'hopLimit');
  const hopsTaken = finiteInteger(input.hopsTaken, 'hopsTaken');
  if (hopLimit < 1 || hopLimit > MAX_HOP_LIMIT || hopsTaken < 0 || hopsTaken > hopLimit) {
    throw new Error('Invalid hop bounds');
  }

  return {
    version,
    packetId: boundedString(input.packetId, 'packetId', 128),
    kind,
    source: boundedString(input.source, 'source', 128),
    destination: boundedString(input.destination, 'destination', 128),
    createdAt,
    expiresAt,
    hopLimit,
    hopsTaken,
    body: boundedString(input.body, 'body', 16 * 1024),
  };
}

export function encodePacket(packet: MeshPacket): Uint8Array {
  const bytes = new TextEncoder().encode(JSON.stringify(packet));
  decodePacket(bytes);
  return bytes;
}

export function forwardPacket(packet: MeshPacket, now: number): MeshPacket | null {
  if (now >= packet.expiresAt || packet.hopsTaken >= packet.hopLimit) return null;
  return { ...packet, hopsTaken: packet.hopsTaken + 1 };
}
