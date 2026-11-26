import type { Conversation } from './conversation';
import type { MembershipSnapshot } from './membership';

export type ChannelOperation = 'rename-channel' | 'archive-channel';

export interface ChannelLifecycleSnapshot {
  readonly conversation: Conversation;
  readonly archived: boolean;
  readonly nextSequence: number;
  readonly previousEventHash: string;
}

export interface FinalizedChannelEvent {
  readonly eventId: string;
  readonly serverId: string;
  readonly conversationId: string;
  readonly sequence: number;
  readonly previousEventHash: string;
  readonly coordinatorUserId: string;
  readonly coordinatorEpoch: number;
  readonly actorUserId: string;
  readonly operation: ChannelOperation;
  readonly channelName?: string;
  readonly createdAt: number;
  readonly actorSignature: string;
  readonly coordinatorSignature: string;
}

export interface ChannelEventAuthenticator {
  verifyActor(event: FinalizedChannelEvent): boolean;
  verifyCoordinator(event: FinalizedChannelEvent, expectedCoordinatorUserId: string): boolean;
  hashFinalizedEvent(event: FinalizedChannelEvent): string;
}

function identifier(value: string, field: string): string {
  if (value.length < 1 || value.length > 128) throw new Error(`Invalid ${field}`);
  return value;
}

function channelName(value: string | undefined): string {
  if (value === undefined) throw new Error('Channel name is required');
  const normalized = value.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (normalized.length < 1 || normalized.length > 80) throw new Error('Invalid channel name');
  return normalized;
}

function immutableSnapshot(
  conversation: Conversation,
  archived: boolean,
  nextSequence: number,
  previousEventHash: string,
): ChannelLifecycleSnapshot {
  return Object.freeze({
    conversation: Object.freeze({
      ...conversation,
      participantUserIds: Object.freeze([...conversation.participantUserIds]),
    }),
    archived,
    nextSequence,
    previousEventHash,
  });
}

export function createChannelLifecycleSnapshot(
  conversation: Conversation,
  genesisHash: string,
): ChannelLifecycleSnapshot {
  if (conversation.kind !== 'public-channel' && conversation.kind !== 'private-channel') {
    throw new Error('Only channels have a channel lifecycle');
  }
  return immutableSnapshot(conversation, false, 1, identifier(genesisHash, 'genesisHash'));
}

function validateEvent(event: FinalizedChannelEvent): void {
  identifier(event.eventId, 'eventId');
  identifier(event.serverId, 'serverId');
  identifier(event.conversationId, 'conversationId');
  identifier(event.previousEventHash, 'previousEventHash');
  identifier(event.coordinatorUserId, 'coordinatorUserId');
  identifier(event.actorUserId, 'actorUserId');
  identifier(event.actorSignature, 'actorSignature');
  identifier(event.coordinatorSignature, 'coordinatorSignature');
  if (!Number.isSafeInteger(event.sequence) || event.sequence < 1) {
    throw new Error('Invalid channel sequence');
  }
  if (!Number.isSafeInteger(event.coordinatorEpoch) || event.coordinatorEpoch < 0) {
    throw new Error('Invalid channel coordinator epoch');
  }
  if (!Number.isSafeInteger(event.createdAt) || event.createdAt < 0) {
    throw new Error('Invalid channel event time');
  }
}

export function applyFinalizedChannelEvent(
  snapshot: ChannelLifecycleSnapshot,
  membership: MembershipSnapshot,
  event: FinalizedChannelEvent,
  authenticator: ChannelEventAuthenticator,
): ChannelLifecycleSnapshot {
  validateEvent(event);
  if (!authenticator.verifyActor(event)) throw new Error('Invalid channel actor signature');
  if (!authenticator.verifyCoordinator(event, membership.coordinatorUserId)) {
    throw new Error('Invalid channel coordinator signature');
  }
  if (event.serverId !== membership.serverId || event.serverId !== snapshot.conversation.serverId) {
    throw new Error('Channel event server mismatch');
  }
  if (event.conversationId !== snapshot.conversation.id) {
    throw new Error('Channel event conversation mismatch');
  }
  if (
    event.coordinatorUserId !== membership.coordinatorUserId ||
    event.coordinatorEpoch !== membership.coordinatorEpoch
  ) {
    throw new Error('Channel event coordinator mismatch');
  }
  if (
    event.sequence !== snapshot.nextSequence ||
    event.previousEventHash !== snapshot.previousEventHash
  ) {
    throw new Error('Channel event chain mismatch');
  }
  const actorRole = membership.members[event.actorUserId];
  if (actorRole !== 'owner' && actorRole !== 'admin') {
    throw new Error('Only a current server owner or administrator can manage channels');
  }
  if (snapshot.archived) throw new Error('Archived channels cannot be modified');

  let conversation = snapshot.conversation;
  let archived: boolean = snapshot.archived;
  if (event.operation === 'rename-channel') {
    conversation = { ...conversation, name: channelName(event.channelName) };
  } else {
    if (event.channelName !== undefined) throw new Error('Archive event cannot rename the channel');
    archived = true;
  }
  return immutableSnapshot(
    conversation,
    archived,
    snapshot.nextSequence + 1,
    identifier(authenticator.hashFinalizedEvent(event), 'channelEventHash'),
  );
}
