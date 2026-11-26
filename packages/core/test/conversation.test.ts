import { describe, expect, it } from 'vitest';

import {
  canAccessConversation,
  createConversation,
  createServerMembership,
  type CreateConversationInput,
  type MembershipSnapshot,
} from '../src';

function membership(): MembershipSnapshot {
  return createServerMembership({
    serverId: 'server',
    ownerUserId: 'owner',
    initialAdminUserIds: ['admin', 'alice', 'bob', 'carol'],
    genesisHash: 'genesis',
  });
}

function input(overrides: Partial<CreateConversationInput> = {}): CreateConversationInput {
  return {
    id: 'conversation',
    serverId: 'server',
    kind: 'public-channel',
    name: ' general ',
    createdByUserId: 'owner',
    createdAt: 100,
    ...overrides,
  };
}

describe('unified conversation access model', () => {
  it('derives public channel access from current server membership', () => {
    const current = membership();
    const conversation = createConversation(input(), current);
    expect(conversation).toMatchObject({ kind: 'public-channel', name: 'general' });
    expect(canAccessConversation(conversation, 'admin', current)).toBe(true);
    expect(canAccessConversation(conversation, 'outsider', current)).toBe(false);
  });

  it('does not grant administrators implicit private channel access', () => {
    const current = membership();
    const conversation = createConversation(
      input({
        kind: 'private-channel',
        name: 'private',
        createdByUserId: 'alice',
        participantUserIds: ['alice', 'bob'],
      }),
      current,
    );
    expect(canAccessConversation(conversation, 'alice', current)).toBe(true);
    expect(canAccessConversation(conversation, 'admin', current)).toBe(false);
  });

  it('requires exactly two distinct current members for direct messages', () => {
    const current = membership();
    const conversation = createConversation(
      input({
        kind: 'direct-message',
        name: undefined,
        createdByUserId: 'alice',
        participantUserIds: ['alice', 'bob'],
      }),
      current,
    );
    expect(canAccessConversation(conversation, 'bob', current)).toBe(true);
    expect(() =>
      createConversation(
        input({
          kind: 'direct-message',
          name: undefined,
          createdByUserId: 'alice',
          participantUserIds: ['alice', 'alice'],
        }),
        current,
      ),
    ).toThrow('unique');
  });

  it('requires three to thirty-two explicit participants for group direct messages', () => {
    const current = membership();
    const conversation = createConversation(
      input({
        kind: 'group-direct-message',
        name: undefined,
        createdByUserId: 'alice',
        participantUserIds: ['alice', 'bob', 'carol'],
      }),
      current,
    );
    expect(conversation.participantUserIds).toEqual(['alice', 'bob', 'carol']);
    expect(() =>
      createConversation(
        input({
          kind: 'group-direct-message',
          name: undefined,
          createdByUserId: 'alice',
          participantUserIds: ['alice', 'bob'],
        }),
        current,
      ),
    ).toThrow('between 3 and 32');
  });

  it('denies a removed member even when the old conversation lists them', () => {
    const current = membership();
    const conversation = createConversation(
      input({
        kind: 'private-channel',
        name: 'private',
        createdByUserId: 'alice',
        participantUserIds: ['alice', 'bob'],
      }),
      current,
    );
    const removed: MembershipSnapshot = Object.freeze({
      ...current,
      members: Object.freeze({ owner: 'owner', admin: 'admin', alice: 'admin', carol: 'admin' }),
    });
    expect(canAccessConversation(conversation, 'bob', removed)).toBe(false);
  });

  it('rejects conversations containing nonmembers or a nonparticipant creator', () => {
    const current = membership();
    expect(() =>
      createConversation(
        input({
          kind: 'private-channel',
          name: 'private',
          participantUserIds: ['owner', 'outsider'],
        }),
        current,
      ),
    ).toThrow('not a current server member');
    expect(() =>
      createConversation(
        input({
          kind: 'private-channel',
          name: 'private',
          createdByUserId: 'owner',
          participantUserIds: ['alice'],
        }),
        current,
      ),
    ).toThrow('creator');
  });
});
