export const ENCRYPTED_MESSAGE_VERSION = 1 as const;
export const MAX_ENCRYPTED_MESSAGE_BYTES = 24 * 1024;
export const MAX_RECEIPT_AUTHENTICATOR_BYTES = 1024;

/**
 * Relay-visible envelope. The ciphertext must contain content and sensitive message metadata.
 * Validation here is structural; the selected production crypto provider must authenticate it.
 */
export interface EncryptedMessageEnvelope {
  readonly version: typeof ENCRYPTED_MESSAGE_VERSION;
  readonly messageId: string;
  readonly destinationScope: string;
  readonly conversationEpoch: number;
  readonly cryptoSuite: string;
  readonly createdAt: number;
  readonly expiresAt: number;
  readonly ciphertext: Uint8Array;
}

export interface DestinationReceipt {
  readonly version: typeof ENCRYPTED_MESSAGE_VERSION;
  readonly receiptId: string;
  readonly messageId: string;
  readonly destinationScope: string;
  readonly conversationEpoch: number;
  readonly kind: 'delivered' | 'read';
  readonly observedAt: number;
  readonly authenticator: Uint8Array;
}

export interface HopReceipt {
  readonly version: typeof ENCRYPTED_MESSAGE_VERSION;
  readonly kind: 'hop-accepted';
  readonly messageId: string;
  readonly acceptingPeerId: string;
  readonly observedAt: number;
}

export type ReceiptAuthenticator = (receipt: DestinationReceipt) => boolean;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function identifier(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length < 1 || value.length > 128) {
    throw new Error(`Invalid ${field}`);
  }
  return value;
}

function safeInteger(value: unknown, field: string, minimum = 0): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum) {
    throw new Error(`Invalid ${field}`);
  }
  return value;
}

function bytes(value: unknown, field: string, maximum: number): Uint8Array {
  if (!(value instanceof Uint8Array) || value.byteLength < 1 || value.byteLength > maximum) {
    throw new Error(`${field} size is outside allowed bounds`);
  }
  return new Uint8Array(value);
}

export function validateEncryptedMessageEnvelope(input: unknown): EncryptedMessageEnvelope {
  if (!isRecord(input)) throw new Error('Encrypted message envelope must be an object');
  if (input.version !== ENCRYPTED_MESSAGE_VERSION) {
    throw new Error('Unsupported encrypted message version');
  }
  const createdAt = safeInteger(input.createdAt, 'createdAt');
  const expiresAt = safeInteger(input.expiresAt, 'expiresAt');
  if (expiresAt <= createdAt) throw new Error('Encrypted message must expire after creation');

  return Object.freeze({
    version: ENCRYPTED_MESSAGE_VERSION,
    messageId: identifier(input.messageId, 'messageId'),
    destinationScope: identifier(input.destinationScope, 'destinationScope'),
    conversationEpoch: safeInteger(input.conversationEpoch, 'conversationEpoch'),
    cryptoSuite: identifier(input.cryptoSuite, 'cryptoSuite'),
    createdAt,
    expiresAt,
    ciphertext: bytes(
      input.ciphertext,
      'Encrypted message ciphertext',
      MAX_ENCRYPTED_MESSAGE_BYTES,
    ),
  });
}

export function validateDestinationReceipt(input: unknown): DestinationReceipt {
  if (!isRecord(input)) throw new Error('Destination receipt must be an object');
  if (input.version !== ENCRYPTED_MESSAGE_VERSION) {
    throw new Error('Unsupported destination receipt version');
  }
  if (input.kind !== 'delivered' && input.kind !== 'read') {
    throw new Error('Invalid destination receipt kind');
  }
  return Object.freeze({
    version: ENCRYPTED_MESSAGE_VERSION,
    receiptId: identifier(input.receiptId, 'receiptId'),
    messageId: identifier(input.messageId, 'messageId'),
    destinationScope: identifier(input.destinationScope, 'destinationScope'),
    conversationEpoch: safeInteger(input.conversationEpoch, 'conversationEpoch'),
    kind: input.kind,
    observedAt: safeInteger(input.observedAt, 'observedAt'),
    authenticator: bytes(
      input.authenticator,
      'Destination receipt authenticator',
      MAX_RECEIPT_AUTHENTICATOR_BYTES,
    ),
  });
}

export function authenticateDestinationReceipt(
  envelope: EncryptedMessageEnvelope,
  receiptInput: unknown,
  authenticate: ReceiptAuthenticator,
): DestinationReceipt {
  const receipt = validateDestinationReceipt(receiptInput);
  if (receipt.messageId !== envelope.messageId) {
    throw new Error('Destination receipt message does not match envelope');
  }
  if (receipt.destinationScope !== envelope.destinationScope) {
    throw new Error('Destination receipt scope does not match envelope');
  }
  if (receipt.conversationEpoch !== envelope.conversationEpoch) {
    throw new Error('Destination receipt epoch does not match envelope');
  }
  if (receipt.observedAt < envelope.createdAt || receipt.observedAt >= envelope.expiresAt) {
    throw new Error('Destination receipt timestamp is outside message lifetime');
  }
  if (!authenticate(receipt)) throw new Error('Destination receipt authentication failed');
  return receipt;
}

export function validateHopReceipt(input: unknown): HopReceipt {
  if (!isRecord(input)) throw new Error('Hop receipt must be an object');
  if (input.version !== ENCRYPTED_MESSAGE_VERSION || input.kind !== 'hop-accepted') {
    throw new Error('Invalid hop receipt');
  }
  return Object.freeze({
    version: ENCRYPTED_MESSAGE_VERSION,
    kind: 'hop-accepted',
    messageId: identifier(input.messageId, 'messageId'),
    acceptingPeerId: identifier(input.acceptingPeerId, 'acceptingPeerId'),
    observedAt: safeInteger(input.observedAt, 'observedAt'),
  });
}
