import { canAccessConversation, type Conversation, type ConversationKind } from './conversation';
import type { ConversationHistoryProjection } from './history';
import type { MembershipSnapshot } from './membership';

export interface ConversationListSource {
  readonly conversation: Conversation;
  readonly history?: ConversationHistoryProjection;
  readonly archived?: boolean;
  readonly lastActivityAt: number;
}

export interface ConversationListEntry {
  readonly conversationId: string;
  readonly kind: ConversationKind;
  readonly name?: string;
  readonly participantUserIds: readonly string[];
  readonly participantEpoch: number;
  readonly unreadCount: number;
  readonly archived: boolean;
  readonly lastActivityAt: number;
}

const DEFAULT_MAX_CONVERSATIONS = 1_000;

function safeInteger(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid ${field}`);
  return value;
}

export function buildConversationList(
  sources: readonly ConversationListSource[],
  viewerUserId: string,
  membership: MembershipSnapshot,
  maxConversations = DEFAULT_MAX_CONVERSATIONS,
): readonly ConversationListEntry[] {
  if (membership.members[viewerUserId] === undefined) {
    throw new Error('Only a current server member can project conversations');
  }
  if (!Number.isSafeInteger(maxConversations) || maxConversations < 1) {
    throw new Error('Invalid conversation list bound');
  }
  if (sources.length > maxConversations) throw new Error('Conversation list source limit reached');

  const ids = new Set<string>();
  const entries: ConversationListEntry[] = [];
  for (const source of sources) {
    const conversation = source.conversation;
    if (ids.has(conversation.id)) throw new Error('Duplicate conversation list source');
    ids.add(conversation.id);
    if (conversation.serverId !== membership.serverId) {
      throw new Error('Conversation list source server mismatch');
    }
    const lastActivityAt = safeInteger(source.lastActivityAt, 'lastActivityAt');
    const archived = source.archived ?? false;
    if (
      archived &&
      conversation.kind !== 'public-channel' &&
      conversation.kind !== 'private-channel'
    ) {
      throw new Error('Only channels can be archived');
    }
    let unreadCount = 0;
    if (source.history !== undefined) {
      if (source.history.conversationId !== conversation.id) {
        throw new Error('Conversation history projection mismatch');
      }
      unreadCount = safeInteger(source.history.unreadCount, 'unreadCount');
      if (unreadCount > source.history.messages.length) {
        throw new Error('Unread count exceeds projected history');
      }
    }
    if (!canAccessConversation(conversation, viewerUserId, membership)) continue;

    entries.push(
      Object.freeze({
        conversationId: conversation.id,
        kind: conversation.kind,
        ...(conversation.name === undefined ? {} : { name: conversation.name }),
        participantUserIds: Object.freeze([...conversation.participantUserIds]),
        participantEpoch: conversation.participantEpoch,
        unreadCount,
        archived,
        lastActivityAt,
      }),
    );
  }
  entries.sort(
    (left, right) =>
      right.lastActivityAt - left.lastActivityAt ||
      left.conversationId.localeCompare(right.conversationId),
  );
  return Object.freeze(entries);
}
