import { ManualClock } from '@mesh/testing';
import { describe, expect, it } from 'vitest';

import { SimulatedNetwork } from '../src/simulated';
import type { TransportEvent } from '../src/transport';

describe('SimulatedNetwork', () => {
  it('discovers, connects, and exchanges bidirectional byte payloads deterministically', async () => {
    const clock = new ManualClock(1_000);
    const network = new SimulatedNetwork(clock, { latencyMs: 5 });
    const alice = network.createTransport('alice');
    const bob = network.createTransport('bob');
    const aliceEvents: TransportEvent[] = [];
    const bobEvents: TransportEvent[] = [];
    alice.subscribe((event) => aliceEvents.push(event));
    bob.subscribe((event) => bobEvents.push(event));
    network.setLink('alice', 'bob', true);

    await bob.startAdvertising('Bob');
    await alice.startDiscovery();
    expect(aliceEvents).toContainEqual({ type: 'peer-found', peerId: 'bob', displayName: 'Bob' });

    await alice.connect('bob');
    clock.advanceBy(5);
    expect(aliceEvents).toContainEqual({
      type: 'connection-state',
      peerId: 'bob',
      state: 'connected',
    });
    expect(bobEvents).toContainEqual({
      type: 'connection-state',
      peerId: 'alice',
      state: 'connected',
    });

    await alice.sendBytes('bob', new TextEncoder().encode('hello'));
    await bob.sendBytes('alice', new TextEncoder().encode('hi'));
    clock.runAll();

    expect(bobEvents).toContainEqual({
      type: 'bytes-received',
      peerId: 'alice',
      data: new TextEncoder().encode('hello'),
    });
    expect(aliceEvents).toContainEqual({
      type: 'bytes-received',
      peerId: 'bob',
      data: new TextEncoder().encode('hi'),
    });
  });

  it('disconnects both peers when a radio link disappears', async () => {
    const clock = new ManualClock();
    const network = new SimulatedNetwork(clock);
    const left = network.createTransport('left');
    const right = network.createTransport('right');
    const events: TransportEvent[] = [];
    left.subscribe((event) => events.push(event));
    network.setLink('left', 'right', true);
    await right.startAdvertising('Right');
    await left.connect('right');
    clock.runAll();

    network.setLink('left', 'right', false);
    expect(events).toContainEqual({
      type: 'connection-state',
      peerId: 'right',
      state: 'disconnected',
      reason: 'link-lost',
    });
  });

  it('rejects transfer without an end-to-end transport connection', async () => {
    const network = new SimulatedNetwork(new ManualClock());
    const left = network.createTransport('left');
    network.createTransport('right');
    await expect(left.sendBytes('right', new Uint8Array([1]))).rejects.toThrow('not connected');
  });

  it('drops selected deliveries deterministically without bypassing later sends', async () => {
    const clock = new ManualClock();
    const network = new SimulatedNetwork(clock, {
      latencyMs: 1,
      shouldDrop: ({ ordinal }) => ordinal === 0,
    });
    const left = network.createTransport('left');
    const right = network.createTransport('right');
    const received: string[] = [];
    right.subscribe((event) => {
      if (event.type === 'bytes-received') received.push(new TextDecoder().decode(event.data));
    });
    network.setLink('left', 'right', true);
    await right.startAdvertising('Right');
    await left.connect('right');
    clock.runAll();

    await left.sendBytes('right', new TextEncoder().encode('dropped'));
    await left.sendBytes('right', new TextEncoder().encode('delivered'));
    clock.runAll();
    expect(received).toEqual(['delivered']);
  });

  it('reorders deliveries through deterministic variable delay', async () => {
    const clock = new ManualClock();
    const network = new SimulatedNetwork(clock, {
      latencyMs: 1,
      additionalDelayMs: ({ ordinal }) => (ordinal === 0 ? 10 : 0),
    });
    const left = network.createTransport('left');
    const right = network.createTransport('right');
    const received: string[] = [];
    right.subscribe((event) => {
      if (event.type === 'bytes-received') received.push(new TextDecoder().decode(event.data));
    });
    network.setLink('left', 'right', true);
    await right.startAdvertising('Right');
    await left.connect('right');
    clock.runAll();

    await left.sendBytes('right', new TextEncoder().encode('first'));
    await left.sendBytes('right', new TextEncoder().encode('second'));
    clock.runAll();
    expect(received).toEqual(['second', 'first']);
  });

  it('reconnects predictably after a partition heals', async () => {
    const clock = new ManualClock();
    const network = new SimulatedNetwork(clock, { latencyMs: 1 });
    const left = network.createTransport('left');
    const right = network.createTransport('right');
    const states: string[] = [];
    left.subscribe((event) => {
      if (event.type === 'connection-state') states.push(event.state);
    });
    network.setLink('left', 'right', true);
    await right.startAdvertising('Right');
    await left.connect('right');
    clock.runAll();
    network.setLink('left', 'right', false);
    network.setLink('left', 'right', true);
    await left.connect('right');
    clock.runAll();

    expect(states).toEqual(['connecting', 'connected', 'disconnected', 'connecting', 'connected']);
  });

  it('allows a peer identity to be recreated after simulated process shutdown', async () => {
    const network = new SimulatedNetwork(new ManualClock());
    const original = network.createTransport('peer');
    await original.shutdown();
    const restarted = network.createTransport('peer');
    expect(restarted.localPeerId).toBe('peer');
  });
});
