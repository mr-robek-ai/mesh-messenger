import type { MembershipSnapshot, ServerRole } from './membership';

export type MemberReachability =
  | 'directly-reachable'
  | 'mesh-reachable'
  | 'recently-observed'
  | 'unknown';

export interface MemberDirectoryProfile {
  readonly userId: string;
  readonly displayName: string;
  readonly identityFingerprint: string;
  readonly avatarUri?: string;
}

export interface PeerObservation {
  readonly userId: string;
  readonly path: 'direct' | 'mesh';
  readonly observedAt: number;
}

export interface PresencePolicy {
  readonly reachableForMs: number;
  readonly recentlyObservedForMs: number;
}

export interface MemberDirectoryEntry {
  readonly userId: string;
  readonly displayName: string;
  readonly identityFingerprint: string;
  readonly avatarUri?: string;
  readonly role: ServerRole;
  readonly reachability: MemberReachability;
  readonly lastObservedAt?: number;
}

export const DEFAULT_PRESENCE_POLICY: PresencePolicy = Object.freeze({
  reachableForMs: 30_000,
  recentlyObservedForMs: 5 * 60_000,
});

function identifier(value: string, field: string): string {
  if (value.length < 1 || value.length > 128) throw new Error(`Invalid ${field}`);
  return value;
}

function safeTimestamp(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid ${field}`);
  return value;
}

function validatePolicy(policy: PresencePolicy): void {
  if (!Number.isSafeInteger(policy.reachableForMs) || policy.reachableForMs < 1) {
    throw new Error('Invalid reachable presence window');
  }
  if (
    !Number.isSafeInteger(policy.recentlyObservedForMs) ||
    policy.recentlyObservedForMs < policy.reachableForMs
  ) {
    throw new Error('Recent presence window must include the reachable window');
  }
}

function validatedProfile(profile: MemberDirectoryProfile): MemberDirectoryProfile {
  const userId = identifier(profile.userId, 'profile userId');
  const displayName = profile.displayName.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (displayName.length < 1 || displayName.length > 64) throw new Error('Invalid display name');
  if (
    profile.identityFingerprint.length < 11 ||
    profile.identityFingerprint.length > 128 ||
    !/^[\x21-\x7e]+$/.test(profile.identityFingerprint)
  ) {
    throw new Error('Invalid identity fingerprint');
  }
  if (profile.avatarUri !== undefined && profile.avatarUri.length > 2048) {
    throw new Error('Avatar URI is too long');
  }
  return Object.freeze({
    userId,
    displayName,
    identityFingerprint: profile.identityFingerprint,
    ...(profile.avatarUri === undefined ? {} : { avatarUri: profile.avatarUri }),
  });
}

export function buildMemberDirectory(
  membership: MembershipSnapshot,
  viewerUserId: string,
  profiles: readonly MemberDirectoryProfile[],
  observations: readonly PeerObservation[],
  nowInput: number,
  policy: PresencePolicy = DEFAULT_PRESENCE_POLICY,
): readonly MemberDirectoryEntry[] {
  if (membership.members[viewerUserId] === undefined) {
    throw new Error('Only current server members can view the member directory');
  }
  if (Object.keys(membership.members).length > 1_000) {
    throw new Error('Member directory exceeds the supported bound');
  }
  const now = safeTimestamp(nowInput, 'current time');
  validatePolicy(policy);

  const profileByUser = new Map<string, MemberDirectoryProfile>();
  for (const input of profiles) {
    const profile = validatedProfile(input);
    if (profileByUser.has(profile.userId)) throw new Error('Duplicate member directory profile');
    profileByUser.set(profile.userId, profile);
  }

  const observationsByUser = new Map<string, PeerObservation[]>();
  for (const observation of observations) {
    const userId = identifier(observation.userId, 'observation userId');
    const observedAt = safeTimestamp(observation.observedAt, 'observedAt');
    if (observedAt > now) throw new Error('Peer observation cannot be in the future');
    if (membership.members[userId] === undefined) continue;
    const userObservations = observationsByUser.get(userId) ?? [];
    userObservations.push(Object.freeze({ userId, path: observation.path, observedAt }));
    observationsByUser.set(userId, userObservations);
  }

  const entries = Object.entries(membership.members).map(([userId, role]) => {
    const profile = profileByUser.get(userId);
    if (!profile) throw new Error(`Missing directory profile for member ${userId}`);
    const presence = derivePresence(observationsByUser.get(userId) ?? [], now, policy);
    return Object.freeze({
      ...profile,
      role,
      reachability: presence.reachability,
      ...(presence.lastObservedAt === undefined ? {} : { lastObservedAt: presence.lastObservedAt }),
    });
  });
  entries.sort(
    (left, right) =>
      left.displayName.localeCompare(right.displayName) || left.userId.localeCompare(right.userId),
  );
  return Object.freeze(entries);
}

function derivePresence(
  observations: readonly PeerObservation[],
  now: number,
  policy: PresencePolicy,
): Pick<MemberDirectoryEntry, 'reachability' | 'lastObservedAt'> {
  const fresh = observations.filter(
    (observation) => now - observation.observedAt <= policy.reachableForMs,
  );
  const latest = observations.reduce<number | undefined>(
    (current, observation) =>
      current === undefined || observation.observedAt > current ? observation.observedAt : current,
    undefined,
  );
  if (fresh.some((observation) => observation.path === 'direct')) {
    return { reachability: 'directly-reachable', lastObservedAt: latest! };
  }
  if (fresh.some((observation) => observation.path === 'mesh')) {
    return { reachability: 'mesh-reachable', lastObservedAt: latest! };
  }
  if (latest !== undefined && now - latest <= policy.recentlyObservedForMs) {
    return { reachability: 'recently-observed', lastObservedAt: latest };
  }
  return { reachability: 'unknown' };
}
