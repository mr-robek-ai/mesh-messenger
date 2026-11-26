export type ServerRole = 'owner' | 'admin' | 'member';

export type MembershipOperation =
  | 'add-member'
  | 'remove-member'
  | 'promote-admin'
  | 'demote-admin'
  | 'transfer-ownership'
  | 'transfer-coordinator';

export interface MembershipPolicy {
  readonly adminsMayAppointAdmins: boolean;
}

export interface MembershipSnapshot {
  readonly serverId: string;
  readonly coordinatorEpoch: number;
  readonly nextSequence: number;
  readonly previousEventHash: string;
  readonly coordinatorUserId: string;
  readonly ownerUserId: string;
  readonly members: Readonly<Record<string, ServerRole>>;
  readonly policy: MembershipPolicy;
}

export interface FinalizedMembershipEvent {
  readonly eventId: string;
  readonly serverId: string;
  readonly coordinatorEpoch: number;
  readonly sequence: number;
  readonly previousEventHash: string;
  readonly coordinatorUserId: string;
  readonly actorUserId: string;
  readonly subjectUserId: string;
  readonly operation: MembershipOperation;
  readonly createdAt: number;
  readonly actorSignature: string;
  readonly coordinatorSignature: string;
}

export interface MembershipEventAuthenticator {
  verifyActor(event: FinalizedMembershipEvent): boolean;
  verifyCoordinator(event: FinalizedMembershipEvent, expectedCoordinatorUserId: string): boolean;
  hashFinalizedEvent(event: FinalizedMembershipEvent): string;
}

export interface CreateServerMembershipInput {
  readonly serverId: string;
  readonly ownerUserId: string;
  readonly initialAdminUserIds?: readonly string[];
  readonly coordinatorUserId?: string;
  readonly genesisHash: string;
  readonly policy?: Partial<MembershipPolicy>;
}

function boundedIdentifier(value: string, field: string): string {
  if (value.length < 1 || value.length > 128) throw new Error(`Invalid ${field}`);
  return value;
}

function roleOf(snapshot: MembershipSnapshot, userId: string): ServerRole | undefined {
  return snapshot.members[userId];
}

function isAdministrator(role: ServerRole | undefined): boolean {
  return role === 'owner' || role === 'admin';
}

function immutableSnapshot(snapshot: MembershipSnapshot): MembershipSnapshot {
  return Object.freeze({
    ...snapshot,
    policy: Object.freeze({ ...snapshot.policy }),
    members: Object.freeze({ ...snapshot.members }),
  });
}

export function createServerMembership(input: CreateServerMembershipInput): MembershipSnapshot {
  const serverId = boundedIdentifier(input.serverId, 'serverId');
  const ownerUserId = boundedIdentifier(input.ownerUserId, 'ownerUserId');
  const genesisHash = boundedIdentifier(input.genesisHash, 'genesisHash');
  const members: Record<string, ServerRole> = { [ownerUserId]: 'owner' };
  for (const adminUserId of input.initialAdminUserIds ?? []) {
    const id = boundedIdentifier(adminUserId, 'initialAdminUserId');
    if (id === ownerUserId || members[id] !== undefined) {
      throw new Error('Initial membership identities must be unique');
    }
    members[id] = 'admin';
  }
  const coordinatorUserId = input.coordinatorUserId ?? ownerUserId;
  if (!isAdministrator(members[coordinatorUserId])) {
    throw new Error('Initial coordinator must be the owner or an initial admin');
  }
  return immutableSnapshot({
    serverId,
    coordinatorEpoch: 0,
    nextSequence: 1,
    previousEventHash: genesisHash,
    coordinatorUserId,
    ownerUserId,
    members,
    policy: { adminsMayAppointAdmins: input.policy?.adminsMayAppointAdmins ?? false },
  });
}

export function applyFinalizedMembershipEvent(
  snapshot: MembershipSnapshot,
  event: FinalizedMembershipEvent,
  authenticator: MembershipEventAuthenticator,
): MembershipSnapshot {
  validateEventShape(event);
  if (!authenticator.verifyActor(event)) throw new Error('Invalid actor signature');
  if (!authenticator.verifyCoordinator(event, snapshot.coordinatorUserId)) {
    throw new Error('Invalid coordinator signature');
  }
  if (event.serverId !== snapshot.serverId) throw new Error('Membership event server mismatch');
  if (event.coordinatorUserId !== snapshot.coordinatorUserId) {
    throw new Error('Membership event coordinator mismatch');
  }
  if (event.coordinatorEpoch !== snapshot.coordinatorEpoch) {
    throw new Error('Membership event coordinator epoch mismatch');
  }
  if (event.sequence !== snapshot.nextSequence)
    throw new Error('Membership event sequence mismatch');
  if (event.previousEventHash !== snapshot.previousEventHash) {
    throw new Error('Membership event previous hash mismatch');
  }

  const actorRole = roleOf(snapshot, event.actorUserId);
  const subjectRole = roleOf(snapshot, event.subjectUserId);
  const members: Record<string, ServerRole> = { ...snapshot.members };
  let ownerUserId = snapshot.ownerUserId;
  let coordinatorUserId = snapshot.coordinatorUserId;
  let coordinatorEpoch = snapshot.coordinatorEpoch;
  let nextSequence = snapshot.nextSequence + 1;

  switch (event.operation) {
    case 'add-member':
      requireAdmin(actorRole, 'add members');
      if (subjectRole !== undefined) throw new Error('Subject is already a server member');
      members[event.subjectUserId] = 'member';
      break;
    case 'remove-member':
      requireAdmin(actorRole, 'remove members');
      if (subjectRole === undefined) throw new Error('Subject is not a server member');
      if (subjectRole === 'owner') throw new Error('Owner cannot be removed');
      if (event.subjectUserId === snapshot.coordinatorUserId) {
        throw new Error('Coordinator must be transferred before removal');
      }
      if (subjectRole === 'admin' && actorRole !== 'owner') {
        throw new Error('Only the owner can remove an administrator');
      }
      delete members[event.subjectUserId];
      break;
    case 'promote-admin':
      if (
        actorRole !== 'owner' &&
        !(actorRole === 'admin' && snapshot.policy.adminsMayAppointAdmins)
      ) {
        throw new Error('Actor cannot promote administrators');
      }
      if (subjectRole !== 'member') throw new Error('Only an ordinary member can be promoted');
      members[event.subjectUserId] = 'admin';
      break;
    case 'demote-admin':
      if (actorRole !== 'owner') throw new Error('Only the owner can demote administrators');
      if (subjectRole !== 'admin') throw new Error('Only an administrator can be demoted');
      if (event.subjectUserId === snapshot.coordinatorUserId) {
        throw new Error('Coordinator must be transferred before demotion');
      }
      members[event.subjectUserId] = 'member';
      break;
    case 'transfer-ownership':
      if (event.actorUserId !== snapshot.ownerUserId || actorRole !== 'owner') {
        throw new Error('Only the current owner can transfer ownership');
      }
      if (subjectRole === undefined || subjectRole === 'owner') {
        throw new Error('Ownership target must be a non-owner member');
      }
      members[event.actorUserId] = 'admin';
      members[event.subjectUserId] = 'owner';
      ownerUserId = event.subjectUserId;
      break;
    case 'transfer-coordinator':
      if (event.actorUserId !== snapshot.ownerUserId || actorRole !== 'owner') {
        throw new Error('Only the owner can transfer the coordinator');
      }
      if (!isAdministrator(subjectRole)) {
        throw new Error('Coordinator target must be an owner or administrator');
      }
      if (event.subjectUserId === snapshot.coordinatorUserId) {
        throw new Error('Coordinator target must be different');
      }
      coordinatorUserId = event.subjectUserId;
      coordinatorEpoch += 1;
      nextSequence = 1;
      break;
  }

  const previousEventHash = boundedIdentifier(
    authenticator.hashFinalizedEvent(event),
    'finalizedEventHash',
  );
  return immutableSnapshot({
    ...snapshot,
    ownerUserId,
    coordinatorUserId,
    coordinatorEpoch,
    nextSequence,
    previousEventHash,
    members,
  });
}

function requireAdmin(role: ServerRole | undefined, operation: string): void {
  if (!isAdministrator(role)) throw new Error(`Actor is not authorized to ${operation}`);
}

function validateEventShape(event: FinalizedMembershipEvent): void {
  boundedIdentifier(event.eventId, 'eventId');
  boundedIdentifier(event.serverId, 'serverId');
  boundedIdentifier(event.previousEventHash, 'previousEventHash');
  boundedIdentifier(event.coordinatorUserId, 'coordinatorUserId');
  boundedIdentifier(event.actorUserId, 'actorUserId');
  boundedIdentifier(event.subjectUserId, 'subjectUserId');
  boundedIdentifier(event.actorSignature, 'actorSignature');
  boundedIdentifier(event.coordinatorSignature, 'coordinatorSignature');
  if (!Number.isSafeInteger(event.coordinatorEpoch) || event.coordinatorEpoch < 0) {
    throw new Error('Invalid coordinatorEpoch');
  }
  if (!Number.isSafeInteger(event.sequence) || event.sequence < 1) {
    throw new Error('Invalid membership sequence');
  }
  if (!Number.isSafeInteger(event.createdAt) || event.createdAt < 0) {
    throw new Error('Invalid membership createdAt');
  }
}
