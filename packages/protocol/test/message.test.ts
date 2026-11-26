import { describe, expect, it, vi } from 'vitest';

import {
  authenticateDestinationReceipt,
  MAX_ENCRYPTED_MESSAGE_BYTES,
  validateEncryptedMessageEnvelope,
  validateHopReceipt,
} from '../src/message';

function envelopeInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 1,
    messageId: 'message-1',
    destinationScope: 'opaque-scope-1',
    conversationEpoch: 3,
    cryptoSuite: 'future-reviewed-suite',
    createdAt: 100,
    expiresAt: 1_000,
    ciphertext: new Uint8Array([1, 2, 3]),
    ...overrides,
  };
}

function receiptInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 1,
    receiptId: 'receipt-1',
    messageId: 'message-1',
    destinationScope: 'opaque-scope-1',
    conversationEpoch: 3,
    kind: 'delivered',
    observedAt: 200,
    authenticator: new Uint8Array([4, 5, 6]),
    ...overrides,
  };
}

describe('encrypted message envelope', () => {
  it('validates bounds and defensively copies opaque ciphertext', () => {
    const source = new Uint8Array([1, 2, 3]);
    const envelope = validateEncryptedMessageEnvelope(envelopeInput({ ciphertext: source }));
    source[0] = 99;
    expect(envelope.ciphertext[0]).toBe(1);
    expect(Object.isFrozen(envelope)).toBe(true);
  });

  it('rejects empty, oversized, expired, and unknown-version envelopes', () => {
    expect(() =>
      validateEncryptedMessageEnvelope(envelopeInput({ ciphertext: new Uint8Array() })),
    ).toThrow('size');
    expect(() =>
      validateEncryptedMessageEnvelope(
        envelopeInput({ ciphertext: new Uint8Array(MAX_ENCRYPTED_MESSAGE_BYTES + 1) }),
      ),
    ).toThrow('size');
    expect(() => validateEncryptedMessageEnvelope(envelopeInput({ expiresAt: 100 }))).toThrow(
      'expire after',
    );
    expect(() => validateEncryptedMessageEnvelope(envelopeInput({ version: 2 }))).toThrow(
      'Unsupported',
    );
  });
});

describe('destination and hop receipt separation', () => {
  it('authenticates a destination receipt only after every envelope binding matches', () => {
    const envelope = validateEncryptedMessageEnvelope(envelopeInput());
    const authenticate = vi.fn(() => true);
    const receipt = authenticateDestinationReceipt(envelope, receiptInput(), authenticate);
    expect(receipt.kind).toBe('delivered');
    expect(authenticate).toHaveBeenCalledOnce();
  });

  it('rejects mismatched scope, epoch, lifetime, and failed authentication', () => {
    const envelope = validateEncryptedMessageEnvelope(envelopeInput());
    expect(() =>
      authenticateDestinationReceipt(
        envelope,
        receiptInput({ destinationScope: 'other' }),
        () => true,
      ),
    ).toThrow('scope');
    expect(() =>
      authenticateDestinationReceipt(envelope, receiptInput({ conversationEpoch: 4 }), () => true),
    ).toThrow('epoch');
    expect(() =>
      authenticateDestinationReceipt(envelope, receiptInput({ observedAt: 1_000 }), () => true),
    ).toThrow('lifetime');
    expect(() => authenticateDestinationReceipt(envelope, receiptInput(), () => false)).toThrow(
      'authentication failed',
    );
  });

  it('models a hop acceptance without destination-delivery fields', () => {
    const hop = validateHopReceipt({
      version: 1,
      kind: 'hop-accepted',
      messageId: 'message-1',
      acceptingPeerId: 'relay-b',
      observedAt: 150,
    });
    expect(hop.kind).toBe('hop-accepted');
    expect(() =>
      authenticateDestinationReceipt(
        validateEncryptedMessageEnvelope(envelopeInput()),
        hop,
        () => true,
      ),
    ).toThrow('receipt kind');
  });
});
