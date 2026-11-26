import { describe, expect, it } from 'vitest';

import {
  applyQueueEvent,
  calculateRetryAt,
  createQueueEntry,
  InMemoryQueueRepository,
  type QueueEntry,
} from '../src';

function entry(overrides: Partial<QueueEntry> = {}): QueueEntry {
  return {
    ...createQueueEntry({
      id: 'queue-1',
      packetId: 'packet-1',
      kind: 'outgoing',
      createdAt: 100,
      expiresAt: 10_000,
      maxAttempts: 3,
      payloadSize: 3,
    }),
    ...overrides,
  };
}

const retryPolicy = { baseDelayMs: 100, maxDelayMs: 1_000, jitterRatio: 0.2 };

describe('queue delivery state machine', () => {
  it('keeps hop acceptance distinct from authenticated destination delivery', () => {
    const pending = applyQueueEvent(entry(), { type: 'transfer-attempted', at: 100 });
    const forwarded = applyQueueEvent(pending, { type: 'hop-accepted', at: 101 });
    expect(forwarded.state).toBe('forwarded');
    expect(() =>
      applyQueueEvent(forwarded, {
        type: 'destination-acknowledged',
        at: 102,
        authenticated: false,
      }),
    ).toThrow('not authenticated');

    const delivered = applyQueueEvent(forwarded, {
      type: 'destination-acknowledged',
      at: 102,
      authenticated: true,
    });
    expect(delivered.state).toBe('delivered');
    expect(
      applyQueueEvent(delivered, { type: 'read-acknowledged', at: 103, authenticated: true }).state,
    ).toBe('read');
  });

  it('rejects illegal and regressive transitions', () => {
    expect(() => applyQueueEvent(entry(), { type: 'hop-accepted', at: 101 })).toThrow(
      'requires pending',
    );
    const failed = applyQueueEvent(entry(), {
      type: 'permanent-failure',
      at: 101,
      reason: 'invalid destination',
    });
    expect(() => applyQueueEvent(failed, { type: 'transfer-attempted', at: 102 })).toThrow(
      'terminal',
    );
    expect(() => applyQueueEvent(entry(), { type: 'transfer-attempted', at: 99 })).toThrow(
      'earlier than scheduled',
    );
  });

  it('calculates capped deterministic retry and fails after the attempt limit', () => {
    expect(calculateRetryAt(1, 1_000, retryPolicy, 0.5)).toBe(1_100);
    expect(calculateRetryAt(20, 1_000, retryPolicy, 1)).toBe(2_200);

    const attempted = applyQueueEvent(entry({ attempts: 2 }), {
      type: 'transfer-attempted',
      at: 100,
    });
    const exhausted = applyQueueEvent(
      attempted,
      { type: 'retry-scheduled', at: 101, reason: 'link lost', jitterSample: 0.5 },
      retryPolicy,
    );
    expect(exhausted).toMatchObject({ state: 'failed', attempts: 3, lastError: 'link lost' });
  });

  it('only expires at or after the declared deadline', () => {
    expect(() => applyQueueEvent(entry(), { type: 'expire', at: 9_999 })).toThrow(
      'before expiresAt',
    );
    expect(applyQueueEvent(entry(), { type: 'expire', at: 10_000 }).state).toBe('expired');
  });
});

describe('InMemoryQueueRepository', () => {
  it('orders ready records and returns defensive payload copies', async () => {
    const repository = new InMemoryQueueRepository();
    await repository.transaction((transaction) => {
      transaction.put({
        entry: entry({ id: 'later', nextAttemptAt: 200 }),
        opaquePayload: new Uint8Array([1, 2, 3]),
      });
      transaction.put({
        entry: entry({ id: 'first', nextAttemptAt: 100 }),
        opaquePayload: new Uint8Array([4, 5, 6]),
      });
    });

    const ready = await repository.transaction((transaction) => transaction.listReady(200, 10));
    expect(ready.map(({ entry: value }) => value.id)).toEqual(['first', 'later']);
    const first = ready[0];
    if (first === undefined) throw new Error('Expected a ready queue record');
    first.opaquePayload[0] = 99;
    const stored = await repository.transaction((transaction) => transaction.get('first'));
    expect(stored?.opaquePayload[0]).toBe(4);
  });

  it('rolls back the transaction when an operation fails', async () => {
    const repository = new InMemoryQueueRepository();
    await expect(
      repository.transaction((transaction) => {
        transaction.put({ entry: entry(), opaquePayload: new Uint8Array([1, 2, 3]) });
        throw new Error('abort');
      }),
    ).rejects.toThrow('abort');
    expect(
      await repository.transaction((transaction) => transaction.get('queue-1')),
    ).toBeUndefined();
  });

  it('finds nonterminal records that crossed their expiry deadline', async () => {
    const repository = new InMemoryQueueRepository();
    await repository.transaction((transaction) => {
      transaction.put({ entry: entry(), opaquePayload: new Uint8Array([1, 2, 3]) });
    });
    const expired = await repository.transaction((transaction) =>
      transaction.listExpired(10_000, 10),
    );
    expect(expired).toHaveLength(1);
  });
});
