import { describe, expect, it } from 'vitest';

import {
  applyFinalizedParticipantEvent,
  createConversation,
  createConversationParticipantSnapshot,
  createServerMembership,
  type FinalizedParticipantEvent,
  type ParticipantEventAuthenticator,
} from '../src';

const membership = createServerMembership({
  serverId: 'server-1',
  ownerUserId: 'owner',
  initialAdminUserIds: ['admin'],
  genesisHash: 'membership-genesis',
});

const withMembers = {
  ...membership,
  members: Object.freeze({
    ...membership.members,
    alice: 'member' as const,
    bob: 'member' as const,
    carol: 'member' as const,
    dave: 'member' as const,
  }),
};

const authenticator: ParticipantEventAuthenticator = {
  verifyActor: () => true,
  verifyCoordinator: () => true,
  hashFinalizedEvent: (event) => `hash-${event.eventId}`,
};

function event(overrides: Partial<FinalizedParticipantEvent> = {}): FinalizedParticipantEvent {
  return {
    eventId: 'participant-event-1',
    serverId: 'server-1',
    conversationId: 'private-1',
    conversationEpoch: 0,
    sequence: 1,
    previousEventHash: 'participant-genesis',
    coordinatorUserId: 'owner',
    coordinatorEpoch: 0,
    actorUserId: 'admin',
    subjectUserId: 'carol',
    operation: 'add-participant',
    createdAt: 100,
    actorSignature: 'actor-signature',
    coordinatorSignature: 'coordinator-signature',
    ...overrides,
  };
}

describe('serialized conversation participant changes', () => {
  it('lets an authenticated server admin add a private-channel participant and advances the chain', () => {
    const conversation = createConversation(
      {
        id: 'private-1',
        serverId: 'server-1',
        kind: 'private-channel',
        name: 'planning',
        participantUserIds: ['admin', 'bob'],
        createdByUserId: 'admin',
        createdAt: 1,
      },
      withMembers,
    );
    const updated = applyFinalizedParticipantEvent(
      createConversationParticipantSnapshot(conversation, 'participant-genesis'),
      withMembers,
      event(),
      authenticator,
    );
    expect(updated).toMatchObject({
      nextSequence: 2,
      previousEventHash: 'hash-participant-event-1',
    });
    expect(updated.conversation).toMatchObject({
      participantEpoch: 1,
      participantUserIds: ['admin', 'bob', 'carol'],
    });
  });

  it('rejects forged, stale, conflicting, and wrong-coordinator changes', () => {
    const conversation = createConversation(
      {
        id: 'private-1',
        serverId: 'server-1',
        kind: 'private-channel',
        name: 'planning',
        participantUserIds: ['admin'],
        createdByUserId: 'admin',
        createdAt: 1,
      },
      withMembers,
    );
    const snapshot = createConversationParticipantSnapshot(conversation, 'participant-genesis');
    expect(() =>
      applyFinalizedParticipantEvent(snapshot, withMembers, event(), {
        ...authenticator,
        verifyActor: () => false,
      }),
    ).toThrow('actor signature');
    expect(() =>
      applyFinalizedParticipantEvent(snapshot, withMembers, event({ sequence: 2 }), authenticator),
    ).toThrow('chain mismatch');
    expect(() =>
      applyFinalizedParticipantEvent(
        snapshot,
        withMembers,
        event({ coordinatorUserId: 'admin' }),
        authenticator,
      ),
    ).toThrow('coordinator mismatch');
  });

  it('allows only the creator to change a group DM and preserves its minimum size', () => {
    const conversation = createConversation(
      {
        id: 'group-1',
        serverId: 'server-1',
        kind: 'group-direct-message',
        participantUserIds: ['alice', 'bob', 'carol', 'dave'],
        createdByUserId: 'alice',
        createdAt: 1,
      },
      withMembers,
    );
    const snapshot = createConversationParticipantSnapshot(conversation, 'participant-genesis');
    expect(() =>
      applyFinalizedParticipantEvent(
        snapshot,
        withMembers,
        event({
          conversationId: 'group-1',
          actorUserId: 'bob',
          subjectUserId: 'dave',
        }),
        authenticator,
      ),
    ).toThrow('creator');
    const removed = applyFinalizedParticipantEvent(
      snapshot,
      withMembers,
      event({
        conversationId: 'group-1',
        actorUserId: 'alice',
        subjectUserId: 'bob',
        operation: 'remove-participant',
      }),
      authenticator,
    );
    expect(removed.conversation.participantUserIds).toEqual(['alice', 'carol', 'dave']);
    expect(() =>
      applyFinalizedParticipantEvent(
        removed,
        withMembers,
        event({
          eventId: 'participant-event-2',
          conversationId: 'group-1',
          conversationEpoch: 1,
          sequence: 2,
          previousEventHash: 'hash-participant-event-1',
          actorUserId: 'alice',
          subjectUserId: 'carol',
          operation: 'remove-participant',
        }),
        authenticator,
      ),
    ).toThrow('at least three');
  });

  it('rejects mutable membership for public channels and direct messages', () => {
    const publicChannel = createConversation(
      {
        id: 'public-1',
        serverId: 'server-1',
        kind: 'public-channel',
        name: 'general',
        createdByUserId: 'owner',
        createdAt: 1,
      },
      withMembers,
    );
    expect(() => createConversationParticipantSnapshot(publicChannel, 'genesis')).toThrow(
      'immutable',
    );
  });
});
