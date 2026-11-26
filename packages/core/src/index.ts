export * from './channel';
export * from './conversation';
export * from './conversation-list';
export * from './directory';
export * from './history';
export * from './join-request';
export * from './membership';
export * from './participant';
export * from './server';

export type UserId = string;
export type DeviceId = string;
export type ServerId = string;
export type ConversationId = string;

export interface LocalIdentityProfile {
  readonly userId: UserId;
  readonly deviceId: DeviceId;
  readonly displayName: string;
  readonly avatarUri?: string;
  readonly identityState: 'development-unsecured' | 'hardware-backed';
  readonly createdAt: number;
}

export interface IdentityInput {
  readonly displayName: string;
  readonly avatarUri?: string;
}

export interface IdentityIdGenerator {
  nextId(): string;
}

function identityRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseDevelopmentIdentityProfile(value: unknown): LocalIdentityProfile {
  if (!identityRecord(value)) throw new Error('Local identity profile must be an object');
  if (
    typeof value.userId !== 'string' ||
    value.userId.length < 1 ||
    value.userId.length > 128 ||
    typeof value.deviceId !== 'string' ||
    value.deviceId.length < 1 ||
    value.deviceId.length > 128
  ) {
    throw new Error('Local identity identifiers are invalid');
  }
  if (
    typeof value.displayName !== 'string' ||
    value.displayName.length < 1 ||
    value.displayName.length > 64
  ) {
    throw new Error('Local identity display name is invalid');
  }
  if (value.identityState !== 'development-unsecured') {
    throw new Error('Unsupported local identity state');
  }
  if (
    typeof value.createdAt !== 'number' ||
    !Number.isSafeInteger(value.createdAt) ||
    value.createdAt < 0
  ) {
    throw new Error('Local identity creation time is invalid');
  }
  if (value.avatarUri !== undefined && typeof value.avatarUri !== 'string') {
    throw new Error('Local identity avatar is invalid');
  }
  return Object.freeze({
    userId: value.userId,
    deviceId: value.deviceId,
    displayName: value.displayName,
    ...(value.avatarUri === undefined ? {} : { avatarUri: value.avatarUri }),
    identityState: 'development-unsecured',
    createdAt: value.createdAt,
  });
}

export function createDevelopmentIdentity(
  input: IdentityInput,
  ids: IdentityIdGenerator,
  now: () => number,
): LocalIdentityProfile {
  const displayName = input.displayName.trim();
  if (displayName.length < 1 || displayName.length > 64) {
    throw new Error('Display name must contain between 1 and 64 characters');
  }

  return {
    userId: ids.nextId(),
    deviceId: ids.nextId(),
    displayName,
    ...(input.avatarUri === undefined ? {} : { avatarUri: input.avatarUri }),
    identityState: 'development-unsecured',
    createdAt: now(),
  };
}
