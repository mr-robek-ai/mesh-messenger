import { describe, expect, it } from 'vitest';

import {
  buildConversationList,
  createConversation,
  createServerMembership,
  type ConversationHistoryProjection,
  type MembershipSnapshot,
} from '../src';

const base = createServerMembership({
  serverId: 'server-1',
  ownerUserId: 'owner',
  initialAdminUserIds: ['admin'],
  genesisHash: 'genesis',
});
const membership: MembershipSnapshot = Object.freeze({
  ...base,
  members: Object.freeze({ ...base.members, alice: 'member', bob: 'member' }),
});

const publicChannel = createConversation(
  {
    id: 'public',
    serverId: 'server-1',
    kind: 'public-channel',
    name: 'general',
    createdByUserId: 'owner',
    createdAt: 1,
  },
  membership,
);
const privateChannel = createConversation(
  {
    id: 'private',
    serverId: 'server-1',
    kind: 'private-channel',
    name: 'private',
    participantUserIds: ['owner', 'alice'],
    createdByUserId: 'owner',
    createdAt: 1,
  },
  membership,
);

function history(conversationId: string, unreadCount: number): ConversationHistoryProjection {
  return {
    conversationId,
    messages: Array.from({ length: unreadCount }, (_, index) => ({
      messageId: `${conversationId}-${index}`,
      conversationId,
      conversationEpoch: 0,
      authorUserId: 'bob',
      authorSequence: index + 1,
      createdAt: index,
      contentKind: 'text' as const,
      protectedContentRef: `ciphertext-${index}`,
    })),
    unreadCount,
    readMessageIds: [],
  };
}

describe('authorized conversation-list projection', () => {
  it('orders authorized entries by local activity and carries unread/archive state', () => {
    const entries = buildConversationList(
      [
        { conversation: publicChannel, history: history('public', 2), lastActivityAt: 100 },
        { conversation: privateChannel, archived: true, lastActivityAt: 200 },
      ],
      'alice',
      membership,
    );
    expect(entries.map(({ conversationId }) => conversationId)).toEqual(['private', 'public']);
    expect(entries[0]).toMatchObject({ archived: true, unreadCount: 0 });
    expect(entries[1]).toMatchObject({ archived: false, unreadCount: 2 });
  });

  it('omits private conversations from nonparticipants even when they are administrators', () => {
    const entries = buildConversationList(
      [
        { conversation: publicChannel, lastActivityAt: 1 },
        { conversation: privateChannel, history: history('private', 1), lastActivityAt: 2 },
      ],
      'admin',
      membership,
    );
    expect(entries.map(({ conversationId }) => conversationId)).toEqual(['public']);
  });

  it('denies removed viewers and rejects duplicates or mismatched history', () => {
    expect(() => buildConversationList([], 'removed', membership)).toThrow('current server member');
    expect(() =>
      buildConversationList(
        [
          { conversation: publicChannel, lastActivityAt: 1 },
          { conversation: publicChannel, lastActivityAt: 2 },
        ],
        'alice',
        membership,
      ),
    ).toThrow('Duplicate');
    expect(() =>
      buildConversationList(
        [{ conversation: publicChannel, history: history('other', 1), lastActivityAt: 1 }],
        'alice',
        membership,
      ),
    ).toThrow('history projection mismatch');
  });

  it('rejects invalid archive types and source growth beyond the configured bound', () => {
    const direct = createConversation(
      {
        id: 'direct',
        serverId: 'server-1',
        kind: 'direct-message',
        participantUserIds: ['alice', 'bob'],
        createdByUserId: 'alice',
        createdAt: 1,
      },
      membership,
    );
    expect(() =>
      buildConversationList(
        [{ conversation: direct, archived: true, lastActivityAt: 1 }],
        'alice',
        membership,
      ),
    ).toThrow('Only channels');
    expect(() =>
      buildConversationList(
        [{ conversation: publicChannel, lastActivityAt: 1 }],
        'alice',
        membership,
        0,
      ),
    ).toThrow('bound');
  });
});
