import { describe, expect, it } from 'vitest';

import { decodePacket, encodePacket, forwardPacket, type MeshPacket } from '../src/index';

const packet: MeshPacket = {
  version: 1,
  packetId: 'packet-1',
  kind: 'diagnostic.text',
  source: 'alice',
  destination: 'carol',
  createdAt: 100,
  expiresAt: 200,
  hopLimit: 3,
  hopsTaken: 0,
  body: 'hello',
};

describe('mesh packet codec', () => {
  it('round trips a versioned packet', () => {
    expect(decodePacket(encodePacket(packet))).toEqual(packet);
  });

  it('rejects malformed and oversized hop metadata', () => {
    const malformed = new TextEncoder().encode(JSON.stringify({ ...packet, hopLimit: 100 }));
    expect(() => decodePacket(malformed)).toThrow('Invalid hop bounds');
    expect(() => decodePacket(new Uint8Array())).toThrow('size');
  });

  it('bounds forwarding by expiry and hop count', () => {
    expect(forwardPacket(packet, 150)?.hopsTaken).toBe(1);
    expect(forwardPacket({ ...packet, hopsTaken: 3 }, 150)).toBeNull();
    expect(forwardPacket(packet, 200)).toBeNull();
  });
});
