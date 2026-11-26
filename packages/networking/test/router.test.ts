import { encodePacket, type MeshPacket } from '@mesh/protocol';
import { ManualClock } from '@mesh/testing';
import { describe, expect, it } from 'vitest';

import { MeshRouter } from '../src/router';
import { SimulatedNetwork } from '../src/simulated';

function packet(overrides: Partial<MeshPacket> = {}): MeshPacket {
  return {
    version: 1,
    packetId: 'packet-1',
    kind: 'diagnostic.text',
    source: 'alice',
    destination: 'carol',
    createdAt: 0,
    expiresAt: 1_000,
    hopLimit: 3,
    hopsTaken: 0,
    body: 'hello through the mesh',
    ...overrides,
  };
}

async function connectedLine(options: { duplicateCount?: number } = {}) {
  const clock = new ManualClock();
  const network = new SimulatedNetwork(clock, { latencyMs: 1, ...options });
  const aliceTransport = network.createTransport('alice');
  const bobTransport = network.createTransport('bob');
  const carolTransport = network.createTransport('carol');
  const authenticate = () => true;
  const alice = new MeshRouter(aliceTransport, clock, { authenticate });
  const bob = new MeshRouter(bobTransport, clock, { authenticate });
  const carol = new MeshRouter(carolTransport, clock, { authenticate });

  network.setLink('alice', 'bob', true);
  network.setLink('bob', 'carol', true);
  await bobTransport.startAdvertising('Bob');
  await carolTransport.startAdvertising('Carol');
  await aliceTransport.connect('bob');
  await bobTransport.connect('carol');
  clock.runAll();

  return { clock, alice, bob, carol };
}

describe('MeshRouter', () => {
  it('delivers A to C through B when A and C have no direct link', async () => {
    const { clock, alice, bob, carol } = await connectedLine();
    const delivered: MeshPacket[] = [];
    carol.subscribeDeliveries((received) => delivered.push(received));

    await alice.publish(packet());
    clock.runAll();
    await Promise.resolve();

    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toMatchObject({ packetId: 'packet-1', hopsTaken: 1 });
    expect(bob.getStats().forwarded).toBe(1);
    expect(carol.getStats().delivered).toBe(1);
  });

  it('suppresses duplicated packets before user delivery', async () => {
    const { clock, alice, bob, carol } = await connectedLine({ duplicateCount: 2 });
    const delivered: MeshPacket[] = [];
    carol.subscribeDeliveries((received) => delivered.push(received));

    await alice.publish(packet());
    clock.runAll();

    expect(delivered).toHaveLength(1);
    expect(bob.getStats().duplicatesDropped).toBeGreaterThanOrEqual(1);
  });

  it('does not forward packets whose hop allowance is exhausted', async () => {
    const { clock, alice, bob, carol } = await connectedLine();
    const delivered: MeshPacket[] = [];
    carol.subscribeDeliveries((received) => delivered.push(received));

    await alice.publish(packet({ hopLimit: 1, hopsTaken: 1 }));
    clock.runAll();

    expect(delivered).toHaveLength(0);
    expect(bob.getStats().expiredOrHopLimited).toBe(1);
  });

  it('requires packets to pass the injected authentication gate', async () => {
    const clock = new ManualClock();
    const network = new SimulatedNetwork(clock);
    const transport = network.createTransport('alice');
    const router = new MeshRouter(transport, clock, { authenticate: () => false });

    await expect(router.publish(packet())).rejects.toThrow('authentication');
  });

  it('stores at a relay and forwards when the destination later becomes reachable', async () => {
    const clock = new ManualClock();
    const network = new SimulatedNetwork(clock, { latencyMs: 1 });
    const aliceTransport = network.createTransport('alice');
    const bobTransport = network.createTransport('bob');
    const carolTransport = network.createTransport('carol');
    const authenticate = () => true;
    const alice = new MeshRouter(aliceTransport, clock, { authenticate });
    const bob = new MeshRouter(bobTransport, clock, { authenticate });
    const carol = new MeshRouter(carolTransport, clock, { authenticate });
    const delivered: MeshPacket[] = [];
    carol.subscribeDeliveries((received) => delivered.push(received));

    network.setLink('alice', 'bob', true);
    await bobTransport.startAdvertising('Bob');
    await aliceTransport.connect('bob');
    clock.runAll();
    await alice.publish(packet());
    clock.runAll();
    expect(delivered).toHaveLength(0);
    expect(bob.getStats().queuedPackets).toBe(1);

    network.setLink('bob', 'carol', true);
    await carolTransport.startAdvertising('Carol');
    await bobTransport.connect('carol');
    clock.runAll();

    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toMatchObject({ packetId: 'packet-1', hopsTaken: 1 });
  });

  it('rejects new local work when bounded queue capacity is exhausted', async () => {
    const clock = new ManualClock();
    const network = new SimulatedNetwork(clock);
    const transport = network.createTransport('alice');
    const router = new MeshRouter(transport, clock, {
      authenticate: () => true,
      maxQueuedPackets: 1,
    });

    await router.publish(packet());
    await expect(router.publish(packet({ packetId: 'packet-2' }))).rejects.toThrow('queue is full');
    expect(router.getStats()).toMatchObject({ queuedPackets: 1, backpressureDropped: 1 });
  });

  it('expires queued packets before a later connection can forward them', async () => {
    const clock = new ManualClock();
    const network = new SimulatedNetwork(clock, { latencyMs: 1 });
    const aliceTransport = network.createTransport('alice');
    const carolTransport = network.createTransport('carol');
    const alice = new MeshRouter(aliceTransport, clock, { authenticate: () => true });
    const carol = new MeshRouter(carolTransport, clock, { authenticate: () => true });
    const delivered: MeshPacket[] = [];
    carol.subscribeDeliveries((received) => delivered.push(received));

    await alice.publish(packet({ expiresAt: 10 }));
    clock.advanceBy(10);
    network.setLink('alice', 'carol', true);
    await carolTransport.startAdvertising('Carol');
    await aliceTransport.connect('carol');
    clock.runAll();

    expect(delivered).toHaveLength(0);
    expect(alice.getStats()).toMatchObject({ queuedPackets: 0, expiredOrHopLimited: 1 });
  });

  it('rate-limits ingress before decoding and resets only at the window boundary', async () => {
    const clock = new ManualClock();
    const network = new SimulatedNetwork(clock, { latencyMs: 1 });
    const aliceTransport = network.createTransport('alice');
    const bobTransport = network.createTransport('bob');
    const bob = new MeshRouter(bobTransport, clock, {
      authenticate: () => true,
      ingressWindowMs: 100,
      maxIngressPacketsPerWindow: 1,
    });
    const delivered: MeshPacket[] = [];
    bob.subscribeDeliveries((received) => delivered.push(received));
    network.setLink('alice', 'bob', true);
    await bobTransport.startAdvertising('Bob');
    await aliceTransport.connect('bob');
    clock.runAll();

    await aliceTransport.sendBytes('bob', encodePacket(packet({ destination: 'bob' })));
    await aliceTransport.sendBytes(
      'bob',
      encodePacket(packet({ packetId: 'packet-2', destination: 'bob' })),
    );
    clock.runAll();
    expect(delivered.map(({ packetId }) => packetId)).toEqual(['packet-1']);
    expect(bob.getStats().rateLimitedDropped).toBe(1);

    clock.advanceBy(100);
    await aliceTransport.sendBytes(
      'bob',
      encodePacket(packet({ packetId: 'packet-3', destination: 'bob' })),
    );
    clock.runAll();
    expect(delivered.map(({ packetId }) => packetId)).toEqual(['packet-1', 'packet-3']);
  });

  it('validates ingress resource limits at construction', () => {
    const clock = new ManualClock();
    const network = new SimulatedNetwork(clock);
    const transport = network.createTransport('alice');
    expect(
      () =>
        new MeshRouter(transport, clock, {
          authenticate: () => true,
          maxIngressBytesPerWindow: 0,
        }),
    ).toThrow('maxIngressBytesPerWindow');
  });
});
