import type { QueueEntry } from './queue';

export interface QueueRecord {
  readonly entry: QueueEntry;
  readonly opaquePayload: Uint8Array;
}

export interface QueueTransaction {
  get(id: string): QueueRecord | undefined;
  put(record: QueueRecord): void;
  remove(id: string): boolean;
  listReady(now: number, limit: number): readonly QueueRecord[];
  listExpired(now: number, limit: number): readonly QueueRecord[];
}

export interface QueueRepository {
  transaction<T>(operation: (transaction: QueueTransaction) => Promise<T> | T): Promise<T>;
}

function cloneRecord(record: QueueRecord): QueueRecord {
  return { entry: { ...record.entry }, opaquePayload: record.opaquePayload.slice() };
}

function cloneMap(source: ReadonlyMap<string, QueueRecord>): Map<string, QueueRecord> {
  return new Map([...source].map(([id, record]) => [id, cloneRecord(record)]));
}

class MemoryTransaction implements QueueTransaction {
  constructor(private readonly records: Map<string, QueueRecord>) {}

  get(id: string): QueueRecord | undefined {
    const record = this.records.get(id);
    return record === undefined ? undefined : cloneRecord(record);
  }

  put(record: QueueRecord): void {
    if (record.opaquePayload.byteLength !== record.entry.payloadSize) {
      throw new Error('Opaque payload length does not match queue metadata');
    }
    this.records.set(record.entry.id, cloneRecord(record));
  }

  remove(id: string): boolean {
    return this.records.delete(id);
  }

  listReady(now: number, limit: number): readonly QueueRecord[] {
    this.validateListArguments(now, limit);
    return [...this.records.values()]
      .filter(
        ({ entry }) =>
          !['delivered', 'read', 'expired', 'failed'].includes(entry.state) &&
          entry.expiresAt > now &&
          entry.nextAttemptAt <= now &&
          entry.attempts < entry.maxAttempts,
      )
      .sort(
        (left, right) =>
          left.entry.nextAttemptAt - right.entry.nextAttemptAt ||
          left.entry.createdAt - right.entry.createdAt ||
          left.entry.id.localeCompare(right.entry.id),
      )
      .slice(0, limit)
      .map(cloneRecord);
  }

  listExpired(now: number, limit: number): readonly QueueRecord[] {
    this.validateListArguments(now, limit);
    return [...this.records.values()]
      .filter(
        ({ entry }) =>
          entry.expiresAt <= now &&
          !['delivered', 'read', 'expired', 'failed'].includes(entry.state),
      )
      .sort((left, right) => left.entry.expiresAt - right.entry.expiresAt)
      .slice(0, limit)
      .map(cloneRecord);
  }

  private validateListArguments(now: number, limit: number): void {
    if (!Number.isSafeInteger(now) || now < 0) throw new Error('Invalid list timestamp');
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 10_000) {
      throw new Error('List limit must be between 1 and 10000');
    }
  }
}

/** Deterministic transactional adapter for tests; it is not durable storage. */
export class InMemoryQueueRepository implements QueueRepository {
  private records = new Map<string, QueueRecord>();
  private tail: Promise<void> = Promise.resolve();

  async transaction<T>(operation: (transaction: QueueTransaction) => Promise<T> | T): Promise<T> {
    let release: () => void = () => {};
    const turn = new Promise<void>((resolve) => {
      release = resolve;
    });
    const previous = this.tail;
    this.tail = previous.then(() => turn);
    await previous;

    const working = cloneMap(this.records);
    try {
      const result = await operation(new MemoryTransaction(working));
      this.records = working;
      return result;
    } finally {
      release();
    }
  }
}
