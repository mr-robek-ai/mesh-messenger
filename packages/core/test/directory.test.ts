import { describe, expect, it } from 'vitest';

import { buildMemberDirectory, createServerMembership } from '../src';

const membership = createServerMembership({
  serverId: 'server-1',
  ownerUserId: 'alice',
  initialAdminUserIds: ['bob'],
  genesisHash: 'genesis',
});

const profiles = [
  { userId: 'alice', displayName: 'Alice', identityFingerprint: 'AAAA-BBBB-CCCC' },
  { userId: 'bob', displayName: 'Bob', identityFingerprint: 'DDDD-EEEE-FFFF' },
];

describe('member directory', () => {
  it('derives partition-aware reachability without claiming global presence', () => {
    const entries = buildMemberDirectory(
      membership,
      'alice',
      profiles,
      [
        { userId: 'alice', path: 'mesh', observedAt: 95_000 },
        { userId: 'alice', path: 'direct', observedAt: 80_000 },
        { userId: 'bob', path: 'mesh', observedAt: 99_000 },
      ],
      100_000,
    );
    expect(entries).toEqual([
      expect.objectContaining({
        userId: 'alice',
        role: 'owner',
        reachability: 'directly-reachable',
        lastObservedAt: 95_000,
      }),
      expect.objectContaining({
        userId: 'bob',
        role: 'admin',
        reachability: 'mesh-reachable',
        lastObservedAt: 99_000,
      }),
    ]);
  });

  it('degrades fresh observations to recent and then unknown', () => {
    expect(
      buildMemberDirectory(
        membership,
        'alice',
        profiles,
        [{ userId: 'bob', path: 'direct', observedAt: 50_000 }],
        100_000,
      )[1],
    ).toMatchObject({ reachability: 'recently-observed', lastObservedAt: 50_000 });
    expect(
      buildMemberDirectory(
        membership,
        'alice',
        profiles,
        [{ userId: 'bob', path: 'direct', observedAt: 1 }],
        1_000_000,
      )[1],
    ).toMatchObject({ reachability: 'unknown' });
  });

  it('denies nonmembers and rejects missing or ambiguous profiles', () => {
    expect(() => buildMemberDirectory(membership, 'mallory', profiles, [], 100)).toThrow(
      'Only current server members',
    );
    expect(() => buildMemberDirectory(membership, 'alice', profiles.slice(0, 1), [], 100)).toThrow(
      'Missing directory profile',
    );
    expect(() =>
      buildMemberDirectory(membership, 'alice', [...profiles, profiles[0]!], [], 100),
    ).toThrow('Duplicate');
  });

  it('ignores observations for nonmembers and rejects future observations', () => {
    expect(
      buildMemberDirectory(
        membership,
        'alice',
        profiles,
        [{ userId: 'mallory', path: 'direct', observedAt: 100 }],
        100,
      ),
    ).toHaveLength(2);
    expect(() =>
      buildMemberDirectory(
        membership,
        'alice',
        profiles,
        [{ userId: 'bob', path: 'direct', observedAt: 101 }],
        100,
      ),
    ).toThrow('future');
  });
});
