import { describe, expect, it } from 'vitest';

import {
  applyFinalizedMembershipEvent,
  createServerMembership,
  type FinalizedMembershipEvent,
  type MembershipEventAuthenticator,
  type MembershipOperation,
  type MembershipSnapshot,
} from '../src';

const authenticator: MembershipEventAuthenticator = {
  verifyActor: (event) => event.actorSignature === 'actor-valid',
  verifyCoordinator: (event, expected) =>
    event.coordinatorSignature === 'coordinator-valid' && event.coordinatorUserId === expected,
  hashFinalizedEvent: (event) => `hash-${event.eventId}`,
};

function snapshot(admins: readonly string[] = ['admin']): MembershipSnapshot {
  return createServerMembership({
    serverId: 'server',
    ownerUserId: 'owner',
    initialAdminUserIds: admins,
    genesisHash: 'genesis',
  });
}

function event(
  current: MembershipSnapshot,
  operation: MembershipOperation,
  actorUserId: string,
  subjectUserId: string,
  overrides: Partial<FinalizedMembershipEvent> = {},
): FinalizedMembershipEvent {
  return {
    eventId: `event-${current.coordinatorEpoch}-${current.nextSequence}`,
    serverId: current.serverId,
    coordinatorEpoch: current.coordinatorEpoch,
    sequence: current.nextSequence,
    previousEventHash: current.previousEventHash,
    coordinatorUserId: current.coordinatorUserId,
    actorUserId,
    subjectUserId,
    operation,
    createdAt: 1,
    actorSignature: 'actor-valid',
    coordinatorSignature: 'coordinator-valid',
    ...overrides,
  };
}

describe('coordinator-serialized membership', () => {
  it('applies authenticated admin additions without mutating the prior snapshot', () => {
    const initial = snapshot();
    const next = applyFinalizedMembershipEvent(
      initial,
      event(initial, 'add-member', 'admin', 'alice'),
      authenticator,
    );
    expect(initial.members.alice).toBeUndefined();
    expect(next.members.alice).toBe('member');
    expect(next).toMatchObject({ nextSequence: 2, previousEventHash: 'hash-event-0-1' });
    expect(Object.isFrozen(next.members)).toBe(true);
  });

  it('rejects forged authentication before applying authorization', () => {
    const initial = snapshot();
    expect(() =>
      applyFinalizedMembershipEvent(
        initial,
        event(initial, 'add-member', 'admin', 'alice', { actorSignature: 'forged' }),
        authenticator,
      ),
    ).toThrow('actor signature');
    expect(() =>
      applyFinalizedMembershipEvent(
        initial,
        event(initial, 'add-member', 'admin', 'alice', {
          coordinatorSignature: 'forged',
        }),
        authenticator,
      ),
    ).toThrow('coordinator signature');
  });

  it('rejects gaps, stale epochs, conflicting predecessors, and wrong coordinators', () => {
    const initial = snapshot();
    const base = event(initial, 'add-member', 'admin', 'alice');
    for (const override of [
      { sequence: 2 },
      { coordinatorEpoch: 1 },
      { previousEventHash: 'conflict' },
      { coordinatorUserId: 'admin' },
    ]) {
      expect(() =>
        applyFinalizedMembershipEvent(initial, { ...base, ...override }, authenticator),
      ).toThrow();
    }
  });

  it('enforces conservative role-management policy', () => {
    let current = snapshot();
    current = applyFinalizedMembershipEvent(
      current,
      event(current, 'add-member', 'admin', 'alice'),
      authenticator,
    );
    expect(() =>
      applyFinalizedMembershipEvent(
        current,
        event(current, 'promote-admin', 'admin', 'alice'),
        authenticator,
      ),
    ).toThrow('cannot promote');
    current = applyFinalizedMembershipEvent(
      current,
      event(current, 'promote-admin', 'owner', 'alice'),
      authenticator,
    );
    expect(current.members.alice).toBe('admin');
    expect(() =>
      applyFinalizedMembershipEvent(
        current,
        event(current, 'remove-member', 'admin', 'alice'),
        authenticator,
      ),
    ).toThrow('Only the owner');
    expect(() =>
      applyFinalizedMembershipEvent(
        current,
        event(current, 'remove-member', 'owner', 'owner'),
        authenticator,
      ),
    ).toThrow('Owner cannot');
  });

  it('transfers ownership while retaining one owner', () => {
    const initial = snapshot();
    const next = applyFinalizedMembershipEvent(
      initial,
      event(initial, 'transfer-ownership', 'owner', 'admin'),
      authenticator,
    );
    expect(next).toMatchObject({ ownerUserId: 'admin' });
    expect(next.members).toMatchObject({ owner: 'admin', admin: 'owner' });
  });

  it('moves coordinator authority to a new epoch and rejects the old coordinator', () => {
    const initial = snapshot();
    const transferred = applyFinalizedMembershipEvent(
      initial,
      event(initial, 'transfer-coordinator', 'owner', 'admin'),
      authenticator,
    );
    expect(transferred).toMatchObject({
      coordinatorUserId: 'admin',
      coordinatorEpoch: 1,
      nextSequence: 1,
      previousEventHash: 'hash-event-0-1',
    });
    expect(() =>
      applyFinalizedMembershipEvent(
        transferred,
        event(transferred, 'add-member', 'owner', 'alice', {
          coordinatorUserId: 'owner',
        }),
        authenticator,
      ),
    ).toThrow('coordinator signature');
  });

  it('requires coordinator transfer before demotion or removal', () => {
    const initial = createServerMembership({
      serverId: 'server',
      ownerUserId: 'owner',
      initialAdminUserIds: ['admin'],
      coordinatorUserId: 'admin',
      genesisHash: 'genesis',
    });
    expect(() =>
      applyFinalizedMembershipEvent(
        initial,
        event(initial, 'demote-admin', 'owner', 'admin'),
        authenticator,
      ),
    ).toThrow('transferred before demotion');
    expect(() =>
      applyFinalizedMembershipEvent(
        initial,
        event(initial, 'remove-member', 'owner', 'admin'),
        authenticator,
      ),
    ).toThrow('transferred before removal');
  });
});
