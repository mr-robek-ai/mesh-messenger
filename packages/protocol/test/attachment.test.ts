import { describe, expect, it } from 'vitest';

import {
  acceptVerifiedAttachmentChunk,
  createAttachmentTransferState,
  createRelayAttachmentEnvelope,
  finalizeAttachmentTransfer,
  missingAttachmentChunks,
  validateAttachmentManifest,
} from '../src/attachment';

const wholeHash = 'a'.repeat(64);
const chunkHashes = ['b'.repeat(64), 'c'.repeat(64), 'd'.repeat(64)];

function manifestInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 1,
    attachmentId: 'attachment-1',
    conversationId: 'conversation-private-1',
    kind: 'image',
    ciphertextSize: 600_000,
    chunkSize: 256 * 1024,
    chunkCount: 3,
    ciphertextSha256: wholeHash,
    chunkSha256: chunkHashes,
    createdAt: 100,
    expiresAt: 200,
    ...overrides,
  };
}

describe('attachment manifest validation', () => {
  it('accepts a bounded versioned manifest and freezes its digest list', () => {
    const manifest = validateAttachmentManifest(manifestInput());
    expect(manifest.chunkCount).toBe(3);
    expect(Object.isFrozen(manifest)).toBe(true);
    expect(Object.isFrozen(manifest.chunkSha256)).toBe(true);
  });

  it('rejects inconsistent, oversized, and malformed manifests', () => {
    expect(() => validateAttachmentManifest(manifestInput({ chunkCount: 2 }))).toThrow(
      'chunk count',
    );
    expect(() =>
      validateAttachmentManifest(manifestInput({ chunkSha256: chunkHashes.slice(1) })),
    ).toThrow('digest count');
    expect(() =>
      validateAttachmentManifest(manifestInput({ ciphertextSize: 16 * 1024 * 1024 })),
    ).toThrow('image limit');
    expect(() =>
      validateAttachmentManifest(manifestInput({ ciphertextSha256: 'not-a-digest' })),
    ).toThrow('ciphertextSha256');
  });

  it('exposes only relay-safe scheduling fields', () => {
    const manifest = validateAttachmentManifest(manifestInput());
    const envelope = createRelayAttachmentEnvelope(manifest);
    expect(envelope).toEqual({
      version: 1,
      attachmentId: 'attachment-1',
      ciphertextSize: 600_000,
      expiresAt: 200,
    });
    expect(JSON.stringify(envelope)).not.toContain('conversation-private-1');
    expect(JSON.stringify(envelope)).not.toContain('image');
    expect(JSON.stringify(envelope)).not.toContain(wholeHash);
  });
});

describe('resumable attachment transfer state', () => {
  it('tracks verified chunks, exact progress, and missing indices deterministically', () => {
    const manifest = validateAttachmentManifest(manifestInput());
    let state = createAttachmentTransferState(manifest, [2]);
    expect(state.verifiedBytes).toBe(600_000 - 2 * 256 * 1024);
    expect(missingAttachmentChunks(manifest, state)).toEqual([0, 1]);

    state = acceptVerifiedAttachmentChunk(manifest, state, 0, chunkHashes[0]!);
    state = acceptVerifiedAttachmentChunk(manifest, state, 1, chunkHashes[1]!);
    expect(state.verifiedBytes).toBe(600_000);
    expect(missingAttachmentChunks(manifest, state)).toEqual([]);

    const complete = finalizeAttachmentTransfer(manifest, state, wholeHash);
    expect(complete.complete).toBe(true);
  });

  it('is idempotent for a valid duplicate chunk and rejects tampering', () => {
    const manifest = validateAttachmentManifest(manifestInput());
    const state = acceptVerifiedAttachmentChunk(
      manifest,
      createAttachmentTransferState(manifest),
      0,
      chunkHashes[0]!,
    );
    expect(acceptVerifiedAttachmentChunk(manifest, state, 0, chunkHashes[0]!)).toBe(state);
    expect(() => acceptVerifiedAttachmentChunk(manifest, state, 1, 'e'.repeat(64))).toThrow(
      'integrity',
    );
    expect(() => finalizeAttachmentTransfer(manifest, state, wholeHash)).toThrow('missing chunks');
  });

  it('rejects corrupt resume metadata', () => {
    const manifest = validateAttachmentManifest(manifestInput());
    expect(() => createAttachmentTransferState(manifest, [0, 0])).toThrow('Duplicate');
    expect(() => createAttachmentTransferState(manifest, [3])).toThrow('outside allowed bounds');
  });
});
