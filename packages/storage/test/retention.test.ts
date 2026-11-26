import { describe, expect, it } from 'vitest';

import { planStorageEviction, type StorageRetentionRecord } from '../src';

function record(
  id: string,
  domain: StorageRetentionRecord['domain'],
  overrides: Partial<StorageRetentionRecord> = {},
): StorageRetentionRecord {
  return {
    id,
    domain,
    sizeBytes: 10,
    createdAt: 100,
    lastAccessedAt: 100,
    ...(domain === 'relay-cache' ? { relayState: 'pending' as const } : {}),
    ...overrides,
  };
}

const policy = {
  relayMaxBytes: 20,
  relayRetentionMs: 1_000,
  attachmentCacheMaxBytes: 20,
};

describe('storage retention planner', () => {
  it('evicts expired relay records before applying the isolated relay quota', () => {
    const plan = planStorageEviction(
      [
        record('expired', 'relay-cache', { createdAt: 1, lastAccessedAt: 1 }),
        record('kept-1', 'relay-cache'),
        record('kept-2', 'relay-cache'),
      ],
      1_001,
      policy,
    );
    expect(plan.evictions).toEqual([
      { id: 'expired', domain: 'relay-cache', sizeBytes: 10, reason: 'expired' },
    ]);
    expect(plan.projectedBytes['relay-cache']).toBe(20);
  });

  it('prefers delivered relay packets, then least-recent records under pressure', () => {
    const plan = planStorageEviction(
      [
        record('recent-pending', 'relay-cache', { lastAccessedAt: 300 }),
        record('old-pending', 'relay-cache', { lastAccessedAt: 150 }),
        record('delivered', 'relay-cache', {
          relayState: 'delivered',
          lastAccessedAt: 400,
        }),
      ],
      500,
      policy,
    );
    expect(plan.evictions.map(({ id }) => id)).toEqual(['delivered']);
    expect(plan.projectedBytes['relay-cache']).toBe(20);
  });

  it('never lets relay quota evict owned history or attachment cache records', () => {
    const plan = planStorageEviction(
      [
        record('owned', 'owned-history', { sizeBytes: 1_000 }),
        record('attachment', 'attachment-cache', { sizeBytes: 20 }),
        record('relay-1', 'relay-cache', { sizeBytes: 20 }),
        record('relay-2', 'relay-cache', { sizeBytes: 20 }),
      ],
      500,
      policy,
    );
    expect(plan.evictions).toEqual([
      { id: 'relay-1', domain: 'relay-cache', sizeBytes: 20, reason: 'domain-quota' },
    ]);
    expect(plan.projectedBytes).toEqual({
      'owned-history': 1_000,
      'relay-cache': 20,
      'attachment-cache': 20,
    });
  });

  it('only evicts owned history when its independent policy is explicitly configured', () => {
    expect(
      planStorageEviction(
        [
          record('owned-old', 'owned-history'),
          record('owned-new', 'owned-history', { createdAt: 200, lastAccessedAt: 200 }),
        ],
        500,
        { ...policy, ownedHistoryMaxBytes: 10 },
      ).evictions,
    ).toEqual([
      { id: 'owned-old', domain: 'owned-history', sizeBytes: 10, reason: 'domain-quota' },
    ]);
  });

  it('rejects invalid metadata and duplicate IDs before planning', () => {
    expect(() =>
      planStorageEviction([record('bad', 'owned-history', { relayState: 'pending' })], 500, policy),
    ).toThrow('Only relay cache');
    expect(() =>
      planStorageEviction(
        [record('same', 'owned-history'), record('same', 'relay-cache')],
        500,
        policy,
      ),
    ).toThrow('Duplicate');
  });
});
