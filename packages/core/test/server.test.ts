import { describe, expect, it, vi } from 'vitest';

import {
  createServerNameProbe,
  createServerWorkspace,
  invitationMatchesServer,
  normalizeServerName,
  validateServerInvitation,
  type ServerInvitation,
} from '../src/server';

function invitation(overrides: Partial<ServerInvitation> = {}): ServerInvitation {
  return {
    version: 1,
    invitationId: 'invite-1',
    serverId: 'server-cryptographic-id',
    serverFingerprint: 'ABCD-EFGH-IJKL',
    secret: new Uint8Array(32).fill(1),
    createdAt: 100,
    expiresAt: 1_000,
    authenticator: new Uint8Array(64).fill(2),
    ...overrides,
  };
}

describe('server identity', () => {
  it('creates an explicit workspace bound to immutable identity and owner membership', () => {
    const publicKey = new Uint8Array(32).fill(7);
    const workspace = createServerWorkspace(
      { displayName: '  Hiking   Friends ', ownerUserId: 'alice' },
      {
        serverId: 'server-cryptographic-id',
        publicIdentityKey: publicKey,
        fingerprint: 'ABCD-EFGH-IJKL',
        genesisHash: 'genesis-hash',
      },
      () => 100,
    );
    publicKey[0] = 99;
    expect(workspace).toMatchObject({
      serverId: 'server-cryptographic-id',
      displayName: 'Hiking Friends',
      fingerprint: 'ABCD-EFGH-IJKL',
      createdAt: 100,
    });
    expect(workspace.publicIdentityKey[0]).toBe(7);
    expect(workspace.membership.members).toEqual({ alice: 'owner' });
  });

  it('treats duplicate display names as labels rather than identity', () => {
    const first = createServerWorkspace(
      { displayName: 'Travel', ownerUserId: 'alice' },
      {
        serverId: 'server-1',
        publicIdentityKey: new Uint8Array(32),
        fingerprint: 'AAAA-BBBB-CCCC',
        genesisHash: 'genesis-1',
      },
      () => 1,
    );
    const second = createServerWorkspace(
      { displayName: 'Travel', ownerUserId: 'bob' },
      {
        serverId: 'server-2',
        publicIdentityKey: new Uint8Array(32),
        fingerprint: 'DDDD-EEEE-FFFF',
        genesisHash: 'genesis-2',
      },
      () => 1,
    );
    expect(first.displayName).toBe(second.displayName);
    expect(first.serverId).not.toBe(second.serverId);
    expect(first.fingerprint).not.toBe(second.fingerprint);
  });
});

describe('server invitation verification', () => {
  it('requires an unexpired high-entropy secret and authenticated server binding', () => {
    const authenticate = vi.fn(() => true);
    const validated = validateServerInvitation(invitation(), 500, authenticate);
    expect(authenticate).toHaveBeenCalledOnce();
    expect(
      invitationMatchesServer(validated, {
        serverId: 'server-cryptographic-id',
        fingerprint: 'ABCD-EFGH-IJKL',
      }),
    ).toBe(true);
    expect(
      invitationMatchesServer(validated, {
        serverId: 'impersonator',
        fingerprint: 'ABCD-EFGH-IJKL',
      }),
    ).toBe(false);
  });

  it('rejects expiry, weak secrets, and failed authentication', () => {
    expect(() => validateServerInvitation(invitation(), 1_000, () => true)).toThrow('expired');
    expect(() =>
      validateServerInvitation(invitation({ secret: new Uint8Array(16) }), 500, () => true),
    ).toThrow('secret size');
    expect(() => validateServerInvitation(invitation(), 500, () => false)).toThrow(
      'authentication failed',
    );
  });
});

describe('private name-probe boundary', () => {
  it('normalizes names deterministically and emits only opaque nonce/probe bytes', () => {
    expect(normalizeServerName('  Hiking   FRIENDS ')).toBe('hiking friends');
    const derive = vi.fn((_name: string, nonce: Uint8Array) => new Uint8Array(32).fill(nonce[0]!));
    const query = createServerNameProbe('  Hiking   FRIENDS ', new Uint8Array(16).fill(4), derive);
    expect(derive).toHaveBeenCalledWith('hiking friends', expect.any(Uint8Array));
    expect(Object.keys(query).sort()).toEqual(['nonce', 'probe', 'version']);
    expect(JSON.stringify(query)).not.toContain('hiking');
  });

  it('rejects empty names, short nonces, and invalid derived probes', () => {
    expect(() => createServerNameProbe(' ', new Uint8Array(16), () => new Uint8Array(32))).toThrow(
      'server name',
    );
    expect(() =>
      createServerNameProbe('travel', new Uint8Array(8), () => new Uint8Array(32)),
    ).toThrow('nonce');
    expect(() =>
      createServerNameProbe('travel', new Uint8Array(16), () => new Uint8Array(8)),
    ).toThrow('probe');
  });
});
