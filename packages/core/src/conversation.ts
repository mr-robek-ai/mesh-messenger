import type { MembershipSnapshot } from './membership';

export type ConversationKind =
  | 'public-channel'
  | 'private-channel'
  | 'direct-message'
  | 'group-direct-message';

export interface Conversation {
  readonly id: string;
  readonly serverId: string;
  readonly kind: ConversationKind;
  readonly name?: string;
  readonly participantUserIds: readonly string[];
  readonly createdByUserId: string;
  readonly createdAt: number;
  readonly participantEpoch: number;
}

export interface CreateConversationInput {
  readonly id: string;
  readonly serverId: string;
  readonly kind: ConversationKind;
  readonly name?: string;
  readonly participantUserIds?: readonly string[];
  readonly createdByUserId: string;
  readonly createdAt: number;
}

function identifier(value: string, field: string): string {
  if (value.length < 1 || value.length > 128) throw new Error(`Invalid ${field}`);
  return value;
}

function normalizedParticipants(values: readonly string[]): readonly string[] {
  const participants = values.map((value) => identifier(value, 'participantUserId'));
  if (new Set(participants).size !== participants.length) {
    throw new Error('Conversation participants must be unique');
  }
  return Object.freeze([...participants].sort());
}

function requireCurrentMember(membership: MembershipSnapshot, userId: string): void {
  if (membership.members[userId] === undefined) {
    throw new Error(`User ${userId} is not a current server member`);
  }
}

export function createConversation(
  input: CreateConversationInput,
  membership: MembershipSnapshot,
): Conversation {
  const id = identifier(input.id, 'conversationId');
  if (input.serverId !== membership.serverId) throw new Error('Conversation server mismatch');
  const createdByUserId = identifier(input.createdByUserId, 'createdByUserId');
  requireCurrentMember(membership, createdByUserId);
  if (
    (input.kind === 'public-channel' || input.kind === 'private-channel') &&
    !['owner', 'admin'].includes(membership.members[createdByUserId]!)
  ) {
    throw new Error('Only a server owner or administrator can create channels');
  }
  if (!Number.isSafeInteger(input.createdAt) || input.createdAt < 0) {
    throw new Error('Invalid conversation createdAt');
  }

  const participants = normalizedParticipants(input.participantUserIds ?? []);
  for (const participant of participants) requireCurrentMember(membership, participant);
  if (input.kind !== 'public-channel' && !participants.includes(createdByUserId)) {
    throw new Error('Conversation creator must be an explicit participant');
  }

  let name: string | undefined;
  switch (input.kind) {
    case 'public-channel':
      if (participants.length !== 0) {
        throw new Error('Public channel access derives from server membership');
      }
      name = channelName(input.name);
      break;
    case 'private-channel':
      if (participants.length < 1 || participants.length > 100) {
        throw new Error('Private channel requires between 1 and 100 participants');
      }
      name = channelName(input.name);
      break;
    case 'direct-message':
      if (participants.length !== 2)
        throw new Error('Direct message requires exactly 2 participants');
      if (input.name !== undefined) throw new Error('Direct message cannot have a channel name');
      break;
    case 'group-direct-message':
      if (participants.length < 3 || participants.length > 32) {
        throw new Error('Group direct message requires between 3 and 32 participants');
      }
      if (input.name !== undefined)
        throw new Error('Group direct message cannot have a channel name');
      break;
  }

  return Object.freeze({
    id,
    serverId: membership.serverId,
    kind: input.kind,
    ...(name === undefined ? {} : { name }),
    participantUserIds: participants,
    createdByUserId,
    createdAt: input.createdAt,
    participantEpoch: 0,
  });
}

export function canAccessConversation(
  conversation: Conversation,
  userId: string,
  membership: MembershipSnapshot,
): boolean {
  if (conversation.serverId !== membership.serverId) return false;
  if (membership.members[userId] === undefined) return false;
  if (conversation.kind === 'public-channel') return true;
  return conversation.participantUserIds.includes(userId);
}

function channelName(value: string | undefined): string {
  if (value === undefined) throw new Error('Channel name is required');
  const normalized = value.trim();
  if (normalized.length < 1 || normalized.length > 80) throw new Error('Invalid channel name');
  return normalized;
}
