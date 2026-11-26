export type MessageContentKind = 'text' | 'image' | 'video' | 'voice';

export interface ConversationMessageRecord {
  readonly messageId: string;
  readonly conversationId: string;
  readonly conversationEpoch: number;
  readonly authorUserId: string;
  readonly authorSequence: number;
  readonly createdAt: number;
  readonly contentKind: MessageContentKind;
  /** Opaque reference to protected local content or an attachment manifest. */
  readonly protectedContentRef: string;
}

export interface MessageAcceptanceEvidence {
  readonly authenticated: boolean;
  readonly authorizedAtConversationEpoch: boolean;
}

export interface ConversationHistoryProjection {
  readonly conversationId: string;
  readonly messages: readonly ConversationMessageRecord[];
  readonly unreadCount: number;
  readonly readMessageIds: readonly string[];
}

export type MessageAcceptanceResult = 'accepted' | 'duplicate';

const DEFAULT_MAX_MESSAGES = 10_000;

function identifier(value: string, field: string): string {
  if (value.length < 1 || value.length > 128) throw new Error(`Invalid ${field}`);
  return value;
}

function positiveInteger(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 1) throw new Error(`Invalid ${field}`);
  return value;
}

function nonnegativeInteger(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid ${field}`);
  return value;
}

function cloneMessage(message: ConversationMessageRecord): ConversationMessageRecord {
  return Object.freeze({ ...message });
}

function messagePosition(message: ConversationMessageRecord): string {
  return `${message.authorUserId}\u0000${message.authorSequence}`;
}

function sameMessage(left: ConversationMessageRecord, right: ConversationMessageRecord): boolean {
  return (
    left.messageId === right.messageId &&
    left.conversationId === right.conversationId &&
    left.conversationEpoch === right.conversationEpoch &&
    left.authorUserId === right.authorUserId &&
    left.authorSequence === right.authorSequence &&
    left.createdAt === right.createdAt &&
    left.contentKind === right.contentKind &&
    left.protectedContentRef === right.protectedContentRef
  );
}

function validateMessage(message: ConversationMessageRecord): void {
  identifier(message.messageId, 'messageId');
  identifier(message.conversationId, 'conversationId');
  nonnegativeInteger(message.conversationEpoch, 'conversationEpoch');
  identifier(message.authorUserId, 'authorUserId');
  positiveInteger(message.authorSequence, 'authorSequence');
  nonnegativeInteger(message.createdAt, 'createdAt');
  identifier(message.protectedContentRef, 'protectedContentRef');
  if (!['text', 'image', 'video', 'voice'].includes(message.contentKind)) {
    throw new Error('Invalid message content kind');
  }
}

/** Deterministic in-memory projection; durable encrypted persistence remains a storage concern. */
export class InMemoryConversationHistory {
  readonly #conversationId: string;
  readonly #localUserId: string;
  readonly #maxMessages: number;
  readonly #byId = new Map<string, ConversationMessageRecord>();
  readonly #byAuthorSequence = new Map<string, ConversationMessageRecord>();
  readonly #read = new Set<string>();

  constructor(conversationId: string, localUserId: string, maxMessages = DEFAULT_MAX_MESSAGES) {
    this.#conversationId = identifier(conversationId, 'conversationId');
    this.#localUserId = identifier(localUserId, 'localUserId');
    this.#maxMessages = positiveInteger(maxMessages, 'maxMessages');
  }

  accept(
    message: ConversationMessageRecord,
    evidence: MessageAcceptanceEvidence,
  ): MessageAcceptanceResult {
    validateMessage(message);
    if (message.conversationId !== this.#conversationId) {
      throw new Error('Message belongs to a different conversation');
    }
    if (!evidence.authenticated) throw new Error('Message is not authenticated');
    if (!evidence.authorizedAtConversationEpoch) {
      throw new Error('Message author was not authorized at the conversation epoch');
    }

    const existing = this.#byId.get(message.messageId);
    if (existing !== undefined) {
      if (sameMessage(existing, message)) return 'duplicate';
      throw new Error('Message ID conflicts with existing content');
    }
    if (this.#byAuthorSequence.has(messagePosition(message))) {
      throw new Error('Message author sequence conflicts with existing content');
    }
    if (this.#byId.size >= this.#maxMessages) throw new Error('Conversation history limit reached');

    const stored = cloneMessage(message);
    this.#byId.set(stored.messageId, stored);
    this.#byAuthorSequence.set(messagePosition(stored), stored);
    if (stored.authorUserId === this.#localUserId) this.#read.add(stored.messageId);
    return 'accepted';
  }

  markRead(messageIds: readonly string[]): void {
    const unique = new Set<string>();
    for (const messageId of messageIds) {
      identifier(messageId, 'messageId');
      if (unique.has(messageId)) continue;
      if (!this.#byId.has(messageId)) throw new Error('Cannot mark an unknown message as read');
      unique.add(messageId);
    }
    for (const messageId of unique) this.#read.add(messageId);
  }

  project(): ConversationHistoryProjection {
    const messages = [...this.#byId.values()]
      .sort(
        (left, right) =>
          left.createdAt - right.createdAt ||
          left.authorUserId.localeCompare(right.authorUserId) ||
          left.authorSequence - right.authorSequence ||
          left.messageId.localeCompare(right.messageId),
      )
      .map(cloneMessage);
    const unreadCount = messages.reduce(
      (count, message) =>
        count +
        (message.authorUserId !== this.#localUserId && !this.#read.has(message.messageId) ? 1 : 0),
      0,
    );
    return Object.freeze({
      conversationId: this.#conversationId,
      messages: Object.freeze(messages),
      unreadCount,
      readMessageIds: Object.freeze([...this.#read].sort()),
    });
  }
}
