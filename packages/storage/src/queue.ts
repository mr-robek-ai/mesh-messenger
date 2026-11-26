export type QueueKind = 'outgoing' | 'relay';

export type DeliveryState =
  | 'stored-locally'
  | 'pending-transfer'
  | 'forwarded'
  | 'delivered'
  | 'read'
  | 'expired'
  | 'failed';

export interface QueueEntry {
  readonly id: string;
  readonly packetId: string;
  readonly kind: QueueKind;
  readonly state: DeliveryState;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly expiresAt: number;
  readonly nextAttemptAt: number;
  readonly attempts: number;
  readonly maxAttempts: number;
  readonly payloadSize: number;
  readonly lastError?: string;
}

export interface CreateQueueEntryInput {
  readonly id: string;
  readonly packetId: string;
  readonly kind: QueueKind;
  readonly createdAt: number;
  readonly expiresAt: number;
  readonly maxAttempts: number;
  readonly payloadSize: number;
}

export interface RetryPolicy {
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly jitterRatio: number;
}

export type QueueEvent =
  | { readonly type: 'transfer-attempted'; readonly at: number }
  | { readonly type: 'hop-accepted'; readonly at: number }
  | {
      readonly type: 'retry-scheduled';
      readonly at: number;
      readonly reason: string;
      readonly jitterSample: number;
    }
  | {
      readonly type: 'destination-acknowledged';
      readonly at: number;
      readonly authenticated: boolean;
    }
  | { readonly type: 'read-acknowledged'; readonly at: number; readonly authenticated: boolean }
  | { readonly type: 'expire'; readonly at: number }
  | { readonly type: 'permanent-failure'; readonly at: number; readonly reason: string };

const TERMINAL_STATES = new Set<DeliveryState>(['read', 'expired', 'failed']);
const MAX_PAYLOAD_BYTES = 32 * 1024 * 1024;

function boundedIdentifier(value: string, field: string): string {
  if (value.length < 1 || value.length > 128) throw new Error(`Invalid ${field}`);
  return value;
}

function safeTimestamp(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid ${field}`);
  return value;
}

function requireNonTerminal(entry: QueueEntry, event: QueueEvent['type']): void {
  if (TERMINAL_STATES.has(entry.state)) {
    throw new Error(`Cannot apply ${event} to terminal state ${entry.state}`);
  }
}

function withUpdate(
  entry: QueueEntry,
  at: number,
  update: Partial<QueueEntry>,
  clearLastError = false,
): QueueEntry {
  safeTimestamp(at, 'event timestamp');
  if (at < entry.updatedAt) throw new Error('Queue event timestamp cannot move backwards');
  const updated = { ...entry, ...update, updatedAt: at };
  if (clearLastError) delete updated.lastError;
  return updated;
}

export function createQueueEntry(input: CreateQueueEntryInput): QueueEntry {
  const createdAt = safeTimestamp(input.createdAt, 'createdAt');
  const expiresAt = safeTimestamp(input.expiresAt, 'expiresAt');
  if (expiresAt <= createdAt) throw new Error('Queue entry must expire after creation');
  if (
    !Number.isSafeInteger(input.maxAttempts) ||
    input.maxAttempts < 1 ||
    input.maxAttempts > 100
  ) {
    throw new Error('maxAttempts must be between 1 and 100');
  }
  if (
    !Number.isSafeInteger(input.payloadSize) ||
    input.payloadSize < 1 ||
    input.payloadSize > MAX_PAYLOAD_BYTES
  ) {
    throw new Error('payloadSize is outside allowed bounds');
  }
  return {
    id: boundedIdentifier(input.id, 'id'),
    packetId: boundedIdentifier(input.packetId, 'packetId'),
    kind: input.kind,
    state: 'stored-locally',
    createdAt,
    updatedAt: createdAt,
    expiresAt,
    nextAttemptAt: createdAt,
    attempts: 0,
    maxAttempts: input.maxAttempts,
    payloadSize: input.payloadSize,
  };
}

export function applyQueueEvent(
  entry: QueueEntry,
  event: QueueEvent,
  retryPolicy?: RetryPolicy,
): QueueEntry {
  if (event.type === 'expire') {
    requireNonTerminal(entry, event.type);
    if (event.at < entry.expiresAt) throw new Error('Queue entry cannot expire before expiresAt');
    return withUpdate(entry, event.at, { state: 'expired' });
  }
  if (event.type === 'permanent-failure') {
    requireNonTerminal(entry, event.type);
    if (event.reason.trim().length === 0) throw new Error('Failure reason is required');
    return withUpdate(entry, event.at, { state: 'failed', lastError: event.reason });
  }

  requireNonTerminal(entry, event.type);
  if (event.at >= entry.expiresAt) throw new Error('Non-expiry event cannot apply after expiresAt');

  switch (event.type) {
    case 'transfer-attempted': {
      if (!['stored-locally', 'pending-transfer', 'forwarded'].includes(entry.state)) {
        throw new Error(`Cannot attempt transfer from ${entry.state}`);
      }
      if (event.at < entry.nextAttemptAt)
        throw new Error('Transfer attempt is earlier than scheduled');
      if (entry.attempts >= entry.maxAttempts) throw new Error('Transfer attempt limit reached');
      return withUpdate(
        entry,
        event.at,
        {
          state: 'pending-transfer',
          attempts: entry.attempts + 1,
        },
        true,
      );
    }
    case 'hop-accepted':
      if (entry.state !== 'pending-transfer')
        throw new Error('Hop receipt requires pending transfer');
      return withUpdate(entry, event.at, { state: 'forwarded' });
    case 'retry-scheduled': {
      if (entry.state !== 'pending-transfer') throw new Error('Retry requires pending transfer');
      if (event.reason.trim().length === 0) throw new Error('Retry reason is required');
      if (retryPolicy === undefined) throw new Error('Retry policy is required');
      if (entry.attempts >= entry.maxAttempts) {
        return withUpdate(entry, event.at, { state: 'failed', lastError: event.reason });
      }
      return withUpdate(entry, event.at, {
        nextAttemptAt: calculateRetryAt(entry.attempts, event.at, retryPolicy, event.jitterSample),
        lastError: event.reason,
      });
    }
    case 'destination-acknowledged':
      if (!event.authenticated) throw new Error('Destination acknowledgement is not authenticated');
      if (entry.state !== 'pending-transfer' && entry.state !== 'forwarded') {
        throw new Error(`Destination acknowledgement cannot apply to ${entry.state}`);
      }
      return withUpdate(entry, event.at, { state: 'delivered' }, true);
    case 'read-acknowledged':
      if (!event.authenticated) throw new Error('Read acknowledgement is not authenticated');
      if (entry.state !== 'delivered')
        throw new Error('Read acknowledgement requires delivered state');
      return withUpdate(entry, event.at, { state: 'read' });
  }
}

export function calculateRetryAt(
  attempts: number,
  now: number,
  policy: RetryPolicy,
  jitterSample: number,
): number {
  safeTimestamp(now, 'retry timestamp');
  if (!Number.isSafeInteger(attempts) || attempts < 1)
    throw new Error('At least one attempt is required');
  if (!Number.isSafeInteger(policy.baseDelayMs) || policy.baseDelayMs < 1) {
    throw new Error('baseDelayMs must be a positive safe integer');
  }
  if (!Number.isSafeInteger(policy.maxDelayMs) || policy.maxDelayMs < policy.baseDelayMs) {
    throw new Error('maxDelayMs must be at least baseDelayMs');
  }
  if (!Number.isFinite(policy.jitterRatio) || policy.jitterRatio < 0 || policy.jitterRatio > 1) {
    throw new Error('jitterRatio must be between 0 and 1');
  }
  if (!Number.isFinite(jitterSample) || jitterSample < 0 || jitterSample > 1) {
    throw new Error('jitterSample must be between 0 and 1');
  }
  const exponent = Math.min(attempts - 1, 30);
  const uncapped = policy.baseDelayMs * 2 ** exponent;
  const capped = Math.min(policy.maxDelayMs, uncapped);
  const jitterMultiplier = 1 + (jitterSample * 2 - 1) * policy.jitterRatio;
  return Math.round(now + capped * jitterMultiplier);
}
