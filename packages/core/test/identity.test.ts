import { describe, expect, it } from 'vitest';

import { createDevelopmentIdentity, parseDevelopmentIdentityProfile } from '../src/index';

describe('development identity', () => {
  it('separates immutable identifiers from the editable display name', () => {
    let id = 0;
    const identity = createDevelopmentIdentity(
      { displayName: '  Alice  ' },
      { nextId: () => `id-${++id}` },
      () => 42,
    );
    expect(identity).toMatchObject({
      userId: 'id-1',
      deviceId: 'id-2',
      displayName: 'Alice',
      identityState: 'development-unsecured',
      createdAt: 42,
    });
  });

  it('rejects empty names', () => {
    expect(() =>
      createDevelopmentIdentity({ displayName: ' ' }, { nextId: () => 'id' }, Date.now),
    ).toThrow('Display name');
  });

  it('parses persisted development profiles without accepting a forged secure state', () => {
    const profile = {
      userId: 'user-1',
      deviceId: 'device-1',
      displayName: 'Alice',
      identityState: 'development-unsecured',
      createdAt: 42,
    } as const;
    expect(parseDevelopmentIdentityProfile(profile)).toEqual(profile);
    expect(() =>
      parseDevelopmentIdentityProfile({ ...profile, identityState: 'hardware-backed' }),
    ).toThrow('Unsupported');
    expect(() => parseDevelopmentIdentityProfile({ ...profile, userId: '' })).toThrow(
      'identifiers',
    );
  });
});
