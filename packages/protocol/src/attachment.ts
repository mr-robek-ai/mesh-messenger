export const ATTACHMENT_MANIFEST_VERSION = 1 as const;
export const DEFAULT_ATTACHMENT_CHUNK_BYTES = 256 * 1024;
export const MIN_ATTACHMENT_CHUNK_BYTES = 64 * 1024;
export const MAX_ATTACHMENT_CHUNK_BYTES = 1024 * 1024;
export const MAX_ATTACHMENT_CHUNKS = 4096;

export type AttachmentKind = 'image' | 'video' | 'voice';

export const ATTACHMENT_CIPHERTEXT_LIMITS: Readonly<Record<AttachmentKind, number>> = {
  image: 15 * 1024 * 1024,
  voice: 25 * 1024 * 1024,
  video: 100 * 1024 * 1024,
};

/**
 * This manifest belongs inside a conversation's authenticated encrypted payload.
 * It must never be exposed directly to an unauthorised relay.
 */
export interface AttachmentManifest {
  readonly version: typeof ATTACHMENT_MANIFEST_VERSION;
  readonly attachmentId: string;
  readonly conversationId: string;
  readonly kind: AttachmentKind;
  readonly ciphertextSize: number;
  readonly chunkSize: number;
  readonly chunkCount: number;
  readonly ciphertextSha256: string;
  readonly chunkSha256: readonly string[];
  readonly createdAt: number;
  readonly expiresAt: number;
}

/** Relay-visible scheduling data. Content type, conversation and digests stay encrypted. */
export interface RelayAttachmentEnvelope {
  readonly version: typeof ATTACHMENT_MANIFEST_VERSION;
  readonly attachmentId: string;
  readonly ciphertextSize: number;
  readonly expiresAt: number;
}

export interface AttachmentTransferState {
  readonly attachmentId: string;
  readonly verifiedChunks: readonly number[];
  readonly verifiedBytes: number;
  readonly complete: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function integer(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw new Error(`Invalid ${field}`);
  }
  return value;
}

function identifier(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length < 1 || value.length > 128) {
    throw new Error(`Invalid ${field}`);
  }
  return value;
}

function sha256(value: unknown, field: string): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{64}$/.test(value)) {
    throw new Error(`Invalid ${field}`);
  }
  return value;
}

function attachmentKind(value: unknown): AttachmentKind {
  if (value !== 'image' && value !== 'video' && value !== 'voice') {
    throw new Error('Invalid attachment kind');
  }
  return value;
}

export function validateAttachmentManifest(input: unknown): AttachmentManifest {
  if (!isRecord(input)) throw new Error('Attachment manifest must be an object');
  if (input.version !== ATTACHMENT_MANIFEST_VERSION) {
    throw new Error('Unsupported attachment manifest version');
  }

  const kind = attachmentKind(input.kind);
  const ciphertextSize = integer(input.ciphertextSize, 'ciphertextSize');
  const chunkSize = integer(input.chunkSize, 'chunkSize');
  const chunkCount = integer(input.chunkCount, 'chunkCount');
  const createdAt = integer(input.createdAt, 'createdAt');
  const expiresAt = integer(input.expiresAt, 'expiresAt');

  if (ciphertextSize < 1 || ciphertextSize > ATTACHMENT_CIPHERTEXT_LIMITS[kind]) {
    throw new Error(`Attachment ciphertext exceeds the ${kind} limit`);
  }
  if (chunkSize < MIN_ATTACHMENT_CHUNK_BYTES || chunkSize > MAX_ATTACHMENT_CHUNK_BYTES) {
    throw new Error('Attachment chunk size is outside allowed bounds');
  }
  const expectedChunkCount = Math.ceil(ciphertextSize / chunkSize);
  if (chunkCount !== expectedChunkCount || chunkCount > MAX_ATTACHMENT_CHUNKS) {
    throw new Error('Attachment chunk count does not match ciphertext size');
  }
  if (!Array.isArray(input.chunkSha256) || input.chunkSha256.length !== chunkCount) {
    throw new Error('Attachment chunk digest count does not match chunk count');
  }
  if (expiresAt <= createdAt) throw new Error('Attachment must expire after creation');

  return Object.freeze({
    version: ATTACHMENT_MANIFEST_VERSION,
    attachmentId: identifier(input.attachmentId, 'attachmentId'),
    conversationId: identifier(input.conversationId, 'conversationId'),
    kind,
    ciphertextSize,
    chunkSize,
    chunkCount,
    ciphertextSha256: sha256(input.ciphertextSha256, 'ciphertextSha256'),
    chunkSha256: Object.freeze(
      input.chunkSha256.map((digest, index) => sha256(digest, `chunkSha256[${index}]`)),
    ),
    createdAt,
    expiresAt,
  });
}

export function createRelayAttachmentEnvelope(
  manifest: AttachmentManifest,
): RelayAttachmentEnvelope {
  return Object.freeze({
    version: manifest.version,
    attachmentId: manifest.attachmentId,
    ciphertextSize: manifest.ciphertextSize,
    expiresAt: manifest.expiresAt,
  });
}

function validateChunkIndex(manifest: AttachmentManifest, index: number): void {
  if (!Number.isSafeInteger(index) || index < 0 || index >= manifest.chunkCount) {
    throw new Error('Attachment chunk index is outside allowed bounds');
  }
}

function chunkBytes(manifest: AttachmentManifest, index: number): number {
  if (index < manifest.chunkCount - 1) return manifest.chunkSize;
  return manifest.ciphertextSize - manifest.chunkSize * (manifest.chunkCount - 1);
}

export function createAttachmentTransferState(
  manifest: AttachmentManifest,
  verifiedChunks: readonly number[] = [],
): AttachmentTransferState {
  const unique = new Set<number>();
  for (const index of verifiedChunks) {
    validateChunkIndex(manifest, index);
    if (unique.has(index)) throw new Error('Duplicate verified attachment chunk index');
    unique.add(index);
  }
  const sorted = [...unique].sort((left, right) => left - right);
  return Object.freeze({
    attachmentId: manifest.attachmentId,
    verifiedChunks: Object.freeze(sorted),
    verifiedBytes: sorted.reduce((total, index) => total + chunkBytes(manifest, index), 0),
    complete: false,
  });
}

export function missingAttachmentChunks(
  manifest: AttachmentManifest,
  state: AttachmentTransferState,
): readonly number[] {
  if (state.attachmentId !== manifest.attachmentId) {
    throw new Error('Attachment transfer state belongs to a different attachment');
  }
  const verified = new Set(state.verifiedChunks);
  return Object.freeze(
    Array.from({ length: manifest.chunkCount }, (_, index) => index).filter(
      (index) => !verified.has(index),
    ),
  );
}

export function acceptVerifiedAttachmentChunk(
  manifest: AttachmentManifest,
  state: AttachmentTransferState,
  index: number,
  observedSha256: string,
): AttachmentTransferState {
  if (state.complete) throw new Error('Attachment transfer is already complete');
  if (state.attachmentId !== manifest.attachmentId) {
    throw new Error('Attachment transfer state belongs to a different attachment');
  }
  validateChunkIndex(manifest, index);
  const observed = sha256(observedSha256, 'observedSha256');
  if (observed !== manifest.chunkSha256[index]) {
    throw new Error('Attachment chunk integrity check failed');
  }
  if (state.verifiedChunks.includes(index)) return state;
  return createAttachmentTransferState(manifest, [...state.verifiedChunks, index]);
}

export function finalizeAttachmentTransfer(
  manifest: AttachmentManifest,
  state: AttachmentTransferState,
  observedCiphertextSha256: string,
): AttachmentTransferState {
  if (state.attachmentId !== manifest.attachmentId) {
    throw new Error('Attachment transfer state belongs to a different attachment');
  }
  if (state.verifiedChunks.length !== manifest.chunkCount) {
    throw new Error('Attachment transfer has missing chunks');
  }
  const observed = sha256(observedCiphertextSha256, 'observedCiphertextSha256');
  if (observed !== manifest.ciphertextSha256) {
    throw new Error('Attachment ciphertext integrity check failed');
  }
  return Object.freeze({ ...state, complete: true });
}
