import type { Conversation } from './conversation';
import type { MembershipSnapshot, ServerRole } from './membership';

export type ParticipantOperation = 'add-participant' | 'remove-participant';

export interface ConversationParticipantSnapshot {
  readonly conversation: Conversation;
  readonly nextSequence: number;
  readonly previousEventHash: string;
}

export interface FinalizedParticipantEvent {
  readonly eventId: string;
  readonly serverId: string;
  readonly conversationId: string;
  readonly conversationEpoch: number;
  readonly sequence: number;
  readonly previousEventHash: string;
  readonly coordinatorUserId: string;
  readonly coordinatorEpoch: number;
  readonly actorUserId: string;
  readonly subjectUserId: string;
  readonly operation: ParticipantOperation;
  readonly createdAt: number;
  readonly actorSignature: string;
  readonly coordinatorSignature: string;
}

export interface ParticipantEventAuthenticator {
  verifyActor(event: FinalizedParticipantEvent): boolean;
  verifyCoordinator(event: FinalizedParticipantEvent, expectedCoordinatorUserId: string): boolean;
  hashFinalizedEvent(event: FinalizedParticipantEvent): string;
}

function identifier(value: string, field: string): string {
  if (value.length < 1 || value.length > 128) throw new Error(`Invalid ${field}`);
  return value;
}

function immutableSnapshot(
  conversation: Conversation,
  nextSequence: number,
  previousEventHash: string,
): ConversationParticipantSnapshot {
  return Object.freeze({
    conversation: Object.freeze({
      ...conversation,
      participantUserIds: Object.freeze([...conversation.participantUserIds]),
    }),
    nextSequence,
    previousEventHash,
  });
}

export function createConversationParticipantSnapshot(
  conversation: Conversation,
  genesisHash: string,
): ConversationParticipantSnapshot {
  if (conversation.kind === 'public-channel' || conversation.kind === 'direct-message') {
    throw new Error('This conversation type has immutable participant membership');
  }
  return immutableSnapshot(conversation, 1, identifier(genesisHash, 'genesisHash'));
}

function isAdmin(role: ServerRole | undefined): boolean {
  return role === 'owner' || role === 'admin';
}

function validateEvent(event: FinalizedParticipantEvent): void {
  identifier(event.eventId, 'eventId');
  identifier(event.serverId, 'serverId');
  identifier(event.conversationId, 'conversationId');
  identifier(event.previousEventHash, 'previousEventHash');
  identifier(event.coordinatorUserId, 'coordinatorUserId');
  identifier(event.actorUserId, 'actorUserId');
  identifier(event.subjectUserId, 'subjectUserId');
  identifier(event.actorSignature, 'actorSignature');
  identifier(event.coordinatorSignature, 'coordinatorSignature');
  for (const [field, value] of [
    ['conversationEpoch', event.conversationEpoch],
    ['coordinatorEpoch', event.coordinatorEpoch],
    ['createdAt', event.createdAt],
  ] as const) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid ${field}`);
  }
  if (!Number.isSafeInteger(event.sequence) || event.sequence < 1) {
    throw new Error('Invalid participant sequence');
  }
}

export function applyFinalizedParticipantEvent(
  snapshot: ConversationParticipantSnapshot,
  membership: MembershipSnapshot,
  event: FinalizedParticipantEvent,
  authenticator: ParticipantEventAuthenticator,
): ConversationParticipantSnapshot {
  validateEvent(event);
  if (!authenticator.verifyActor(event)) throw new Error('Invalid participant actor signature');
  if (!authenticator.verifyCoordinator(event, membership.coordinatorUserId)) {
    throw new Error('Invalid participant coordinator signature');
  }
  const conversation = snapshot.conversation;
  if (event.serverId !== conversation.serverId || event.serverId !== membership.serverId) {
    throw new Error('Participant event server mismatch');
  }
  if (event.conversationId !== conversation.id) {
    throw new Error('Participant event conversation mismatch');
  }
  if (
    event.coordinatorUserId !== membership.coordinatorUserId ||
    event.coordinatorEpoch !== membership.coordinatorEpoch
  ) {
    throw new Error('Participant event coordinator mismatch');
  }
  if (
    event.conversationEpoch !== conversation.participantEpoch ||
    event.sequence !== snapshot.nextSequence ||
    event.previousEventHash !== snapshot.previousEventHash
  ) {
    throw new Error('Participant event chain mismatch');
  }

  const actorRole = membership.members[event.actorUserId];
  if (actorRole === undefined) throw new Error('Participant actor is not a current server member');
  if (conversation.kind === 'private-channel' && !isAdmin(actorRole)) {
    throw new Error('Only a server owner or administrator can manage private-channel participants');
  }
  if (
    conversation.kind === 'group-direct-message' &&
    event.actorUserId !== conversation.createdByUserId
  ) {
    throw new Error('Only the group conversation creator can manage participants');
  }

  const participants = new Set(conversation.participantUserIds);
  if (event.operation === 'add-participant') {
    if (membership.members[event.subjectUserId] === undefined) {
      throw new Error('Added participant is not a current server member');
    }
    if (participants.has(event.subjectUserId)) throw new Error('User is already a participant');
    participants.add(event.subjectUserId);
  } else {
    if (!participants.has(event.subjectUserId)) throw new Error('User is not a participant');
    if (event.subjectUserId === conversation.createdByUserId) {
      throw new Error('Conversation creator cannot be removed in the MVP');
    }
    participants.delete(event.subjectUserId);
  }

  const participantUserIds = [...participants].sort();
  if (conversation.kind === 'private-channel' && participantUserIds.length < 1) {
    throw new Error('Private channel must retain at least one participant');
  }
  if (conversation.kind === 'private-channel' && participantUserIds.length > 100) {
    throw new Error('Private channel participant limit reached');
  }
  if (conversation.kind === 'group-direct-message' && participantUserIds.length < 3) {
    throw new Error('Group direct message must retain at least three participants');
  }
  if (conversation.kind === 'group-direct-message' && participantUserIds.length > 32) {
    throw new Error('Group direct message participant limit reached');
  }

  const previousEventHash = identifier(
    authenticator.hashFinalizedEvent(event),
    'participantEventHash',
  );
  return immutableSnapshot(
    {
      ...conversation,
      participantUserIds,
      participantEpoch: conversation.participantEpoch + 1,
    },
    snapshot.nextSequence + 1,
    previousEventHash,
  );
}
