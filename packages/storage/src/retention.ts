export type StorageDomain = 'owned-history' | 'relay-cache' | 'attachment-cache';
export type RelayRetentionState = 'pending' | 'forwarded' | 'delivered';

export interface StorageRetentionRecord {
  readonly id: string;
  readonly domain: StorageDomain;
  readonly sizeBytes: number;
  readonly createdAt: number;
  readonly lastAccessedAt: number;
  readonly expiresAt?: number;
  readonly relayState?: RelayRetentionState;
}

export interface StorageRetentionPolicy {
  readonly relayMaxBytes: number;
  readonly relayRetentionMs: number;
  readonly attachmentCacheMaxBytes: number;
  /** Undefined means owned history is never automatically quota-evicted. */
  readonly ownedHistoryMaxBytes?: number;
}

export interface StorageEvictionDecision {
  readonly id: string;
  readonly domain: StorageDomain;
  readonly sizeBytes: number;
  readonly reason: 'expired' | 'domain-quota';
}

export interface StorageEvictionPlan {
  readonly evictions: readonly StorageEvictionDecision[];
  readonly projectedBytes: Readonly<Record<StorageDomain, number>>;
}

export const DEFAULT_STORAGE_RETENTION_POLICY: StorageRetentionPolicy = Object.freeze({
  relayMaxBytes: 512 * 1024 * 1024,
  relayRetentionMs: 72 * 60 * 60 * 1000,
  attachmentCacheMaxBytes: 1024 * 1024 * 1024,
});

function nonnegativeInteger(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid ${field}`);
  return value;
}

function positiveInteger(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 1) throw new Error(`Invalid ${field}`);
  return value;
}

function validateRecord(record: StorageRetentionRecord): void {
  if (record.id.length < 1 || record.id.length > 128) throw new Error('Invalid storage record ID');
  positiveInteger(record.sizeBytes, 'storage record size');
  nonnegativeInteger(record.createdAt, 'storage record createdAt');
  nonnegativeInteger(record.lastAccessedAt, 'storage record lastAccessedAt');
  if (record.lastAccessedAt < record.createdAt) {
    throw new Error('Storage record access cannot predate creation');
  }
  if (record.expiresAt !== undefined) {
    nonnegativeInteger(record.expiresAt, 'storage record expiresAt');
    if (record.expiresAt <= record.createdAt) {
      throw new Error('Storage record must expire after creation');
    }
  }
  if (record.domain === 'relay-cache' && record.relayState === undefined) {
    throw new Error('Relay cache record requires a relay state');
  }
  if (record.domain !== 'relay-cache' && record.relayState !== undefined) {
    throw new Error('Only relay cache records can have a relay state');
  }
}

function validatePolicy(policy: StorageRetentionPolicy): void {
  nonnegativeInteger(policy.relayMaxBytes, 'relay quota');
  positiveInteger(policy.relayRetentionMs, 'relay retention');
  nonnegativeInteger(policy.attachmentCacheMaxBytes, 'attachment cache quota');
  if (policy.ownedHistoryMaxBytes !== undefined) {
    nonnegativeInteger(policy.ownedHistoryMaxBytes, 'owned history quota');
  }
}

function quotaFor(domain: StorageDomain, policy: StorageRetentionPolicy): number | undefined {
  switch (domain) {
    case 'relay-cache':
      return policy.relayMaxBytes;
    case 'attachment-cache':
      return policy.attachmentCacheMaxBytes;
    case 'owned-history':
      return policy.ownedHistoryMaxBytes;
  }
}

function isExpired(
  record: StorageRetentionRecord,
  now: number,
  policy: StorageRetentionPolicy,
): boolean {
  if (record.expiresAt !== undefined && record.expiresAt <= now) return true;
  return record.domain === 'relay-cache' && now - record.createdAt >= policy.relayRetentionMs;
}

function quotaOrder(left: StorageRetentionRecord, right: StorageRetentionRecord): number {
  const leftDelivered = left.domain === 'relay-cache' && left.relayState === 'delivered' ? 0 : 1;
  const rightDelivered = right.domain === 'relay-cache' && right.relayState === 'delivered' ? 0 : 1;
  return (
    leftDelivered - rightDelivered ||
    left.lastAccessedAt - right.lastAccessedAt ||
    left.createdAt - right.createdAt ||
    left.id.localeCompare(right.id)
  );
}

export function planStorageEviction(
  records: readonly StorageRetentionRecord[],
  nowInput: number,
  policy: StorageRetentionPolicy = DEFAULT_STORAGE_RETENTION_POLICY,
): StorageEvictionPlan {
  const now = nonnegativeInteger(nowInput, 'current time');
  validatePolicy(policy);
  const ids = new Set<string>();
  for (const record of records) {
    validateRecord(record);
    if (ids.has(record.id)) throw new Error('Duplicate storage record ID');
    ids.add(record.id);
  }

  const projected: Record<StorageDomain, number> = {
    'owned-history': 0,
    'relay-cache': 0,
    'attachment-cache': 0,
  };
  const evictions: StorageEvictionDecision[] = [];
  const survivors = new Map<StorageDomain, StorageRetentionRecord[]>([
    ['owned-history', []],
    ['relay-cache', []],
    ['attachment-cache', []],
  ]);

  for (const record of records) {
    if (isExpired(record, now, policy)) {
      evictions.push(
        Object.freeze({
          id: record.id,
          domain: record.domain,
          sizeBytes: record.sizeBytes,
          reason: 'expired',
        }),
      );
      continue;
    }
    const next = projected[record.domain] + record.sizeBytes;
    if (!Number.isSafeInteger(next)) throw new Error('Storage domain byte total is too large');
    projected[record.domain] = next;
    survivors.get(record.domain)!.push(record);
  }

  for (const domain of ['relay-cache', 'attachment-cache', 'owned-history'] as const) {
    const quota = quotaFor(domain, policy);
    if (quota === undefined || projected[domain] <= quota) continue;
    for (const record of survivors.get(domain)!.sort(quotaOrder)) {
      evictions.push(
        Object.freeze({
          id: record.id,
          domain,
          sizeBytes: record.sizeBytes,
          reason: 'domain-quota',
        }),
      );
      projected[domain] -= record.sizeBytes;
      if (projected[domain] <= quota) break;
    }
  }

  return Object.freeze({
    evictions: Object.freeze(evictions),
    projectedBytes: Object.freeze({ ...projected }),
  });
}
