import { describe, expect, it } from 'vitest';

import { InMemoryConversationHistory, type ConversationMessageRecord } from '../src/history';

const accepted = { authenticated: true, authorizedAtConversationEpoch: true };

function message(
  messageId: string,
  authorUserId: string,
  authorSequence: number,
  overrides: Partial<ConversationMessageRecord> = {},
): ConversationMessageRecord {
  return {
    messageId,
    conversationId: 'conversation-1',
    conversationEpoch: 2,
    authorUserId,
    authorSequence,
    createdAt: 100,
    contentKind: 'text',
    protectedContentRef: `ciphertext:${messageId}`,
    ...overrides,
  };
}

describe('in-memory conversation history', () => {
  it('accepts authenticated authorized messages idempotently', () => {
    const history = new InMemoryConversationHistory('conversation-1', 'alice');
    const incoming = message('message-1', 'bob', 1);
    expect(history.accept(incoming, accepted)).toBe('accepted');
    expect(history.accept(incoming, accepted)).toBe('duplicate');
    expect(history.project()).toMatchObject({ unreadCount: 1, messages: [incoming] });
  });

  it('rejects unauthenticated, unauthorized, cross-conversation, and conflicting messages', () => {
    const history = new InMemoryConversationHistory('conversation-1', 'alice');
    expect(() =>
      history.accept(message('message-1', 'bob', 1), {
        authenticated: false,
        authorizedAtConversationEpoch: true,
      }),
    ).toThrow('not authenticated');
    expect(() =>
      history.accept(message('message-1', 'bob', 1), {
        authenticated: true,
        authorizedAtConversationEpoch: false,
      }),
    ).toThrow('not authorized');
    expect(() =>
      history.accept(message('message-1', 'bob', 1, { conversationId: 'other' }), accepted),
    ).toThrow('different conversation');

    history.accept(message('message-1', 'bob', 1), accepted);
    expect(() =>
      history.accept(message('message-1', 'bob', 1, { protectedContentRef: 'changed' }), accepted),
    ).toThrow('Message ID conflicts');
    expect(() => history.accept(message('message-2', 'bob', 1), accepted)).toThrow(
      'author sequence conflicts',
    );
  });

  it('orders concurrent messages deterministically without using time as authorization', () => {
    const history = new InMemoryConversationHistory('conversation-1', 'alice');
    history.accept(message('bob-2', 'bob', 2, { createdAt: 200 }), accepted);
    history.accept(message('carol-1', 'carol', 1, { createdAt: 100 }), accepted);
    history.accept(message('alice-1', 'alice', 1, { createdAt: 200 }), accepted);
    expect(history.project().messages.map(({ messageId }) => messageId)).toEqual([
      'carol-1',
      'alice-1',
      'bob-2',
    ]);
    expect(history.project().unreadCount).toBe(2);
  });

  it('marks explicit known messages read and treats local authorship as already read', () => {
    const history = new InMemoryConversationHistory('conversation-1', 'alice');
    history.accept(message('alice-1', 'alice', 1), accepted);
    history.accept(message('bob-1', 'bob', 1), accepted);
    expect(history.project().unreadCount).toBe(1);
    history.markRead(['bob-1', 'bob-1']);
    expect(history.project()).toMatchObject({
      unreadCount: 0,
      readMessageIds: ['alice-1', 'bob-1'],
    });
    expect(() => history.markRead(['unknown'])).toThrow('unknown message');
  });

  it('enforces a configured history bound before mutation', () => {
    const history = new InMemoryConversationHistory('conversation-1', 'alice', 1);
    history.accept(message('message-1', 'bob', 1), accepted);
    expect(() => history.accept(message('message-2', 'bob', 2), accepted)).toThrow('history limit');
    expect(history.project().messages).toHaveLength(1);
  });
});
