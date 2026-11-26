import { describe, expect, it } from 'vitest';

import {
  applyJoinRequestEvent,
  createJoinRequest,
  isJoinRequestRateLimited,
  type JoinRequest,
} from '../src';

function request(): JoinRequest {
  return createJoinRequest({
    id: 'join-1',
    serverId: 'server-1',
    requesterUserId: 'alice',
    requesterFingerprint: 'AA:BB:CC',
    createdAt: 100,
    expiresAt: 1_000,
  });
}

describe('join request state machine', () => {
  it('binds approval to an authorized administrator and finalized membership event', () => {
    const approved = applyJoinRequestEvent(request(), {
      type: 'approve',
      at: 200,
      administratorUserId: 'admin',
      administratorAuthorized: true,
      finalizedMembershipEventId: 'membership-7',
    });
    expect(approved).toMatchObject({
      status: 'approved',
      decidedByUserId: 'admin',
      finalizedMembershipEventId: 'membership-7',
    });
    expect(() =>
      applyJoinRequestEvent(approved, {
        type: 'reject',
        at: 201,
        administratorUserId: 'admin',
        administratorAuthorized: true,
      }),
    ).toThrow('already approved');
  });

  it('rejects unauthorized or late administrative decisions', () => {
    expect(() =>
      applyJoinRequestEvent(request(), {
        type: 'approve',
        at: 200,
        administratorUserId: 'member',
        administratorAuthorized: false,
        finalizedMembershipEventId: 'membership-7',
      }),
    ).toThrow('not authorized');
    expect(() =>
      applyJoinRequestEvent(request(), {
        type: 'reject',
        at: 1_000,
        administratorUserId: 'admin',
        administratorAuthorized: true,
      }),
    ).toThrow('too late');
  });

  it('allows only the requester to cancel', () => {
    expect(() =>
      applyJoinRequestEvent(request(), { type: 'cancel', at: 200, requesterUserId: 'mallory' }),
    ).toThrow('Only the requester');
    expect(
      applyJoinRequestEvent(request(), { type: 'cancel', at: 200, requesterUserId: 'alice' })
        .status,
    ).toBe('cancelled');
  });

  it('expires only at the declared deadline', () => {
    expect(() => applyJoinRequestEvent(request(), { type: 'expire', at: 999 })).toThrow(
      'before expiresAt',
    );
    expect(applyJoinRequestEvent(request(), { type: 'expire', at: 1_000 }).status).toBe('expired');
  });
});

describe('join request rate limiting', () => {
  it('is deterministic at the inclusive window boundary', () => {
    const policy = { maximumRequests: 3, windowMs: 100 };
    expect(isJoinRequestRateLimited([899, 900, 950], 1_000, policy)).toBe(false);
    expect(isJoinRequestRateLimited([900, 950, 1_000], 1_000, policy)).toBe(true);
  });

  it('rejects timestamps from the future', () => {
    expect(() =>
      isJoinRequestRateLimited([1_001], 1_000, { maximumRequests: 1, windowMs: 100 }),
    ).toThrow('future');
  });
});
