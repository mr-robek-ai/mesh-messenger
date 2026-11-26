import { describe, expect, it } from 'vitest';

import {
  applyFinalizedChannelEvent,
  createChannelLifecycleSnapshot,
  createConversation,
  createServerMembership,
  type ChannelEventAuthenticator,
  type FinalizedChannelEvent,
} from '../src';

const membership = createServerMembership({
  serverId: 'server-1',
  ownerUserId: 'owner',
  initialAdminUserIds: ['admin'],
  genesisHash: 'membership-genesis',
});
const withMember = Object.freeze({
  ...membership,
  members: Object.freeze({ ...membership.members, member: 'member' as const }),
});
const authenticator: ChannelEventAuthenticator = {
  verifyActor: () => true,
  verifyCoordinator: () => true,
  hashFinalizedEvent: (event) => `hash-${event.eventId}`,
};

function conversation() {
  return createConversation(
    {
      id: 'channel-1',
      serverId: 'server-1',
      kind: 'public-channel',
      name: 'general',
      createdByUserId: 'owner',
      createdAt: 1,
    },
    withMember,
  );
}

function event(overrides: Partial<FinalizedChannelEvent> = {}): FinalizedChannelEvent {
  return {
    eventId: 'channel-event-1',
    serverId: 'server-1',
    conversationId: 'channel-1',
    sequence: 1,
    previousEventHash: 'channel-genesis',
    coordinatorUserId: 'owner',
    coordinatorEpoch: 0,
    actorUserId: 'admin',
    operation: 'rename-channel',
    channelName: ' trip planning ',
    createdAt: 100,
    actorSignature: 'actor-signature',
    coordinatorSignature: 'coordinator-signature',
    ...overrides,
  };
}

describe('channel lifecycle authorization', () => {
  it('prevents ordinary members from creating channels', () => {
    expect(() =>
      createConversation(
        {
          id: 'channel-member',
          serverId: 'server-1',
          kind: 'public-channel',
          name: 'general',
          createdByUserId: 'member',
          createdAt: 1,
        },
        withMember,
      ),
    ).toThrow('owner or administrator');
  });

  it('applies authenticated coordinator-serialized rename and archive events', () => {
    const renamed = applyFinalizedChannelEvent(
      createChannelLifecycleSnapshot(conversation(), 'channel-genesis'),
      withMember,
      event(),
      authenticator,
    );
    expect(renamed).toMatchObject({
      archived: false,
      nextSequence: 2,
      previousEventHash: 'hash-channel-event-1',
      conversation: { name: 'trip planning' },
    });
    const archived = applyFinalizedChannelEvent(
      renamed,
      withMember,
      event({
        eventId: 'channel-event-2',
        sequence: 2,
        previousEventHash: 'hash-channel-event-1',
        operation: 'archive-channel',
        channelName: undefined,
      }),
      authenticator,
    );
    expect(archived.archived).toBe(true);
    expect(() =>
      applyFinalizedChannelEvent(
        archived,
        withMember,
        event({
          eventId: 'channel-event-3',
          sequence: 3,
          previousEventHash: 'hash-channel-event-2',
        }),
        authenticator,
      ),
    ).toThrow('Archived');
  });

  it('rejects ordinary, stale, wrong-coordinator, and forged management events', () => {
    const snapshot = createChannelLifecycleSnapshot(conversation(), 'channel-genesis');
    expect(() =>
      applyFinalizedChannelEvent(
        snapshot,
        withMember,
        event({ actorUserId: 'member' }),
        authenticator,
      ),
    ).toThrow('owner or administrator');
    expect(() =>
      applyFinalizedChannelEvent(snapshot, withMember, event({ sequence: 2 }), authenticator),
    ).toThrow('chain mismatch');
    expect(() =>
      applyFinalizedChannelEvent(
        snapshot,
        withMember,
        event({ coordinatorUserId: 'admin' }),
        authenticator,
      ),
    ).toThrow('coordinator mismatch');
    expect(() =>
      applyFinalizedChannelEvent(snapshot, withMember, event(), {
        ...authenticator,
        verifyActor: () => false,
      }),
    ).toThrow('actor signature');
  });

  it('does not apply channel lifecycle events to direct conversations', () => {
    const direct = createConversation(
      {
        id: 'direct-1',
        serverId: 'server-1',
        kind: 'direct-message',
        participantUserIds: ['owner', 'member'],
        createdByUserId: 'owner',
        createdAt: 1,
      },
      withMember,
    );
    expect(() => createChannelLifecycleSnapshot(direct, 'genesis')).toThrow('Only channels');
  });
});
