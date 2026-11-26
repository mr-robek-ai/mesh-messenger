import { describe, expect, it } from 'vitest';

import {
  computeMissingSyncRequests,
  InMemorySyncEventIndex,
  MAX_SYNC_REQUEST_EVENTS,
  type SyncEventRecord,
  type SyncSummary,
} from '../src/sync';

const accepted = { authenticated: true, authorized: true };

function event(sequence: number, overrides: Partial<SyncEventRecord> = {}): SyncEventRecord {
  return {
    streamId: 'conversation-1',
    eventId: `alice-${sequence}`,
    authorId: 'alice',
    sequence,
    previousAuthorEventId: sequence === 1 ? null : `alice-${sequence - 1}`,
    payload: new Uint8Array([sequence]),
    ...overrides,
  };
}

describe('idempotent sync event index', () => {
  it('accepts authenticated events once and returns defensive event copies', () => {
    const index = new InMemorySyncEventIndex();
    const first = event(1);
    expect(index.accept(first, accepted)).toBe('accepted');
    expect(index.accept(first, accepted)).toBe('duplicate');

    const selected = index.eventsFor([
      { streamId: 'conversation-1', authorId: 'alice', start: 1, end: 1 },
    ]);
    selected[0]!.payload[0] = 99;
    expect(
      index.eventsFor([{ streamId: 'conversation-1', authorId: 'alice', start: 1, end: 1 }])[0]!
        .payload[0],
    ).toBe(1);
  });

  it('rejects unauthenticated, unauthorized, conflicting, and broken-chain events', () => {
    const index = new InMemorySyncEventIndex();
    expect(() => index.accept(event(1), { authenticated: false, authorized: true })).toThrow(
      'not authenticated',
    );
    expect(() => index.accept(event(1), { authenticated: true, authorized: false })).toThrow(
      'not authorized',
    );
    index.accept(event(1), accepted);
    expect(() => index.accept(event(1, { eventId: 'other' }), accepted)).toThrow(
      'sequence conflicts',
    );
    expect(() =>
      index.accept(event(2, { previousAuthorEventId: 'not-alice-1' }), accepted),
    ).toThrow('predecessor');
  });

  it('validates an out-of-order author chain when the missing predecessor arrives', () => {
    const index = new InMemorySyncEventIndex();
    index.accept(event(2), accepted);
    expect(() => index.accept(event(1, { eventId: 'wrong-first' }), accepted)).toThrow('successor');
    expect(index.accept(event(1), accepted)).toBe('accepted');
  });

  it('compresses sparse per-author inventories into ordered ranges', () => {
    const index = new InMemorySyncEventIndex();
    index.accept(event(3), accepted);
    index.accept(event(1), accepted);
    index.accept(
      event(5, { authorId: 'bob', eventId: 'bob-5', previousAuthorEventId: 'bob-4' }),
      accepted,
    );
    expect(index.summary('conversation-1').authors).toEqual([
      {
        authorId: 'alice',
        ranges: [
          { start: 1, end: 1 },
          { start: 3, end: 3 },
        ],
      },
      { authorId: 'bob', ranges: [{ start: 5, end: 5 }] },
    ]);
  });
});

describe('bounded sync reconciliation', () => {
  it('requests only ranges present remotely and missing locally', () => {
    const local: SyncSummary = {
      version: 1,
      streamId: 'conversation-1',
      authors: [
        {
          authorId: 'alice',
          ranges: [
            { start: 2, end: 3 },
            { start: 6, end: 6 },
          ],
        },
      ],
    };
    const remote: SyncSummary = {
      version: 1,
      streamId: 'conversation-1',
      authors: [
        { authorId: 'alice', ranges: [{ start: 1, end: 8 }] },
        { authorId: 'bob', ranges: [{ start: 1, end: 2 }] },
      ],
    };
    expect(computeMissingSyncRequests(local, remote)).toEqual([
      { streamId: 'conversation-1', authorId: 'alice', start: 1, end: 1 },
      { streamId: 'conversation-1', authorId: 'alice', start: 4, end: 5 },
      { streamId: 'conversation-1', authorId: 'alice', start: 7, end: 8 },
      { streamId: 'conversation-1', authorId: 'bob', start: 1, end: 2 },
    ]);
  });

  it('caps a response request before untrusted ranges can cause unbounded work', () => {
    const empty: SyncSummary = { version: 1, streamId: 'conversation-1', authors: [] };
    const remote: SyncSummary = {
      version: 1,
      streamId: 'conversation-1',
      authors: [{ authorId: 'alice', ranges: [{ start: 1, end: 10_000 }] }],
    };
    const requests = computeMissingSyncRequests(empty, remote);
    expect(requests).toEqual([
      {
        streamId: 'conversation-1',
        authorId: 'alice',
        start: 1,
        end: MAX_SYNC_REQUEST_EVENTS,
      },
    ]);
  });

  it('rejects noncanonical summaries and cross-stream reconciliation', () => {
    const empty: SyncSummary = { version: 1, streamId: 'conversation-1', authors: [] };
    expect(() =>
      computeMissingSyncRequests(empty, {
        version: 1,
        streamId: 'conversation-1',
        authors: [
          {
            authorId: 'alice',
            ranges: [
              { start: 1, end: 2 },
              { start: 3, end: 4 },
            ],
          },
        ],
      }),
    ).toThrow('non-adjacent');
    expect(() =>
      computeMissingSyncRequests(empty, { version: 1, streamId: 'other', authors: [] }),
    ).toThrow('different sync streams');
  });
});
