import {
  createServerMembership,
  type MembershipPolicy,
  type MembershipSnapshot,
} from './membership';

export interface ServerIdentityMaterial {
  readonly serverId: string;
  readonly publicIdentityKey: Uint8Array;
  readonly fingerprint: string;
  readonly genesisHash: string;
}

export interface ServerWorkspace {
  readonly serverId: string;
  readonly displayName: string;
  readonly publicIdentityKey: Uint8Array;
  readonly fingerprint: string;
  readonly createdAt: number;
  readonly membership: MembershipSnapshot;
}

export interface CreateServerWorkspaceInput {
  readonly displayName: string;
  readonly ownerUserId: string;
  readonly membershipPolicy?: Partial<MembershipPolicy>;
}

export interface ServerInvitation {
  readonly version: 1;
  readonly invitationId: string;
  readonly serverId: string;
  readonly serverFingerprint: string;
  readonly secret: Uint8Array;
  readonly createdAt: number;
  readonly expiresAt: number;
  readonly authenticator: Uint8Array;
}

export interface ServerNameProbe {
  readonly version: 1;
  readonly nonce: Uint8Array;
  readonly probe: Uint8Array;
}

export type ServerInvitationAuthenticator = (invitation: ServerInvitation) => boolean;
export type ServerNameProbeDeriver = (normalizedName: string, nonce: Uint8Array) => Uint8Array;

function identifier(value: string, field: string): string {
  if (value.length < 1 || value.length > 128) throw new Error(`Invalid ${field}`);
  return value;
}

function timestamp(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid ${field}`);
  return value;
}

function boundedBytes(
  value: Uint8Array,
  field: string,
  minimum: number,
  maximum: number,
): Uint8Array {
  if (value.byteLength < minimum || value.byteLength > maximum) {
    throw new Error(`${field} size is outside allowed bounds`);
  }
  return new Uint8Array(value);
}

function fingerprint(value: string): string {
  if (value.length < 11 || value.length > 128 || !/^[\x21-\x7e]+$/.test(value)) {
    throw new Error('Invalid server fingerprint');
  }
  return value;
}

export function normalizeServerName(value: string): string {
  const normalized = value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  if (normalized.length < 1 || normalized.length > 80) throw new Error('Invalid server name');
  return normalized;
}

export function createServerWorkspace(
  input: CreateServerWorkspaceInput,
  material: ServerIdentityMaterial,
  now: () => number,
): ServerWorkspace {
  const serverId = identifier(material.serverId, 'serverId');
  const ownerUserId = identifier(input.ownerUserId, 'ownerUserId');
  const displayName = input.displayName.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (displayName.length < 1 || displayName.length > 80) throw new Error('Invalid server name');
  const createdAt = timestamp(now(), 'createdAt');
  const publicIdentityKey = boundedBytes(
    material.publicIdentityKey,
    'Server public identity key',
    32,
    1024,
  );
  const serverFingerprint = fingerprint(material.fingerprint);
  const membership = createServerMembership({
    serverId,
    ownerUserId,
    genesisHash: identifier(material.genesisHash, 'genesisHash'),
    ...(input.membershipPolicy === undefined ? {} : { policy: input.membershipPolicy }),
  });
  return Object.freeze({
    serverId,
    displayName,
    publicIdentityKey,
    fingerprint: serverFingerprint,
    createdAt,
    membership,
  });
}

export function validateServerInvitation(
  input: ServerInvitation,
  now: number,
  authenticate: ServerInvitationAuthenticator,
): ServerInvitation {
  if (input.version !== 1) throw new Error('Unsupported server invitation version');
  const createdAt = timestamp(input.createdAt, 'createdAt');
  const expiresAt = timestamp(input.expiresAt, 'expiresAt');
  if (expiresAt <= createdAt) throw new Error('Server invitation must expire after creation');
  if (timestamp(now, 'current time') >= expiresAt) throw new Error('Server invitation has expired');
  const invitation = Object.freeze({
    version: 1 as const,
    invitationId: identifier(input.invitationId, 'invitationId'),
    serverId: identifier(input.serverId, 'serverId'),
    serverFingerprint: fingerprint(input.serverFingerprint),
    secret: boundedBytes(input.secret, 'Server invitation secret', 32, 128),
    createdAt,
    expiresAt,
    authenticator: boundedBytes(input.authenticator, 'Server invitation authenticator', 16, 1024),
  });
  if (!authenticate(invitation)) throw new Error('Server invitation authentication failed');
  return invitation;
}

export function invitationMatchesServer(
  invitation: ServerInvitation,
  server: Pick<ServerWorkspace, 'serverId' | 'fingerprint'>,
): boolean {
  return (
    invitation.serverId === server.serverId && invitation.serverFingerprint === server.fingerprint
  );
}

export function createServerNameProbe(
  displayName: string,
  nonceInput: Uint8Array,
  derive: ServerNameProbeDeriver,
): ServerNameProbe {
  const normalizedName = normalizeServerName(displayName);
  const nonce = boundedBytes(nonceInput, 'Discovery nonce', 16, 64);
  const derived = derive(normalizedName, new Uint8Array(nonce));
  const probe = boundedBytes(derived, 'Discovery probe', 16, 64);
  return Object.freeze({ version: 1 as const, nonce, probe });
}
