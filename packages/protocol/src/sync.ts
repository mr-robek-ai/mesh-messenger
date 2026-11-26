export const SYNC_SUMMARY_VERSION = 1 as const;
export const MAX_SYNC_AUTHORS = 64;
export const MAX_SYNC_RANGES_PER_AUTHOR = 128;
export const MAX_SYNC_REQUEST_RANGES = 64;
export const MAX_SYNC_REQUEST_EVENTS = 512;
export const MAX_SYNC_EVENT_BYTES = 32 * 1024;
export const MAX_SYNC_RESPONSE_BYTES = 256 * 1024;

export interface SyncSequenceRange {
  readonly start: number;
  readonly end: number;
}

export interface SyncAuthorSummary {
  readonly authorId: string;
  readonly ranges: readonly SyncSequenceRange[];
}

export interface SyncSummary {
  readonly version: typeof SYNC_SUMMARY_VERSION;
  readonly streamId: string;
  readonly authors: readonly SyncAuthorSummary[];
}

export interface SyncRangeRequest {
  readonly streamId: string;
  readonly authorId: string;
  readonly start: number;
  readonly end: number;
}

export interface SyncEventRecord {
  readonly streamId: string;
  readonly eventId: string;
  readonly authorId: string;
  readonly sequence: number;
  readonly previousAuthorEventId: string | null;
  readonly payload: Uint8Array;
}

export interface SyncAcceptanceEvidence {
  readonly authenticated: boolean;
  readonly authorized: boolean;
}

export type SyncAcceptResult = 'accepted' | 'duplicate';

function identifier(value: string, field: string): string {
  if (value.length < 1 || value.length > 128) throw new Error(`Invalid ${field}`);
  return value;
}

function sequence(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 1) throw new Error(`Invalid ${field}`);
  return value;
}

function cloneRange(range: SyncSequenceRange): SyncSequenceRange {
  return Object.freeze({ start: range.start, end: range.end });
}

function validateRanges(ranges: readonly SyncSequenceRange[]): void {
  if (ranges.length > MAX_SYNC_RANGES_PER_AUTHOR) throw new Error('Too many sync ranges');
  let previousEnd = 0;
  for (const range of ranges) {
    sequence(range.start, 'range start');
    sequence(range.end, 'range end');
    if (range.end < range.start || range.start <= previousEnd + (previousEnd === 0 ? 0 : 1)) {
      throw new Error('Sync ranges must be ordered, disjoint, and non-adjacent');
    }
    previousEnd = range.end;
  }
}

export function validateSyncSummary(summary: SyncSummary): SyncSummary {
  if (summary.version !== SYNC_SUMMARY_VERSION) throw new Error('Unsupported sync summary version');
  identifier(summary.streamId, 'streamId');
  if (summary.authors.length > MAX_SYNC_AUTHORS) throw new Error('Too many sync authors');
  let previousAuthor = '';
  const authors = summary.authors.map((author) => {
    const authorId = identifier(author.authorId, 'authorId');
    if (previousAuthor !== '' && authorId <= previousAuthor) {
      throw new Error('Sync authors must be unique and sorted');
    }
    previousAuthor = authorId;
    validateRanges(author.ranges);
    return Object.freeze({ authorId, ranges: Object.freeze(author.ranges.map(cloneRange)) });
  });
  return Object.freeze({
    version: SYNC_SUMMARY_VERSION,
    streamId: summary.streamId,
    authors: Object.freeze(authors),
  });
}

function compressSequences(values: readonly number[]): readonly SyncSequenceRange[] {
  if (values.length === 0) return Object.freeze([]);
  const ranges: SyncSequenceRange[] = [];
  let start = values[0]!;
  let end = start;
  for (const current of values.slice(1)) {
    if (current === end + 1) {
      end = current;
      continue;
    }
    ranges.push(Object.freeze({ start, end }));
    start = current;
    end = current;
  }
  ranges.push(Object.freeze({ start, end }));
  if (ranges.length > MAX_SYNC_RANGES_PER_AUTHOR) {
    throw new Error('Sync inventory is too fragmented to summarize safely');
  }
  return Object.freeze(ranges);
}

function eventKey(event: Pick<SyncEventRecord, 'streamId' | 'authorId' | 'sequence'>): string {
  return `${event.streamId}\u0000${event.authorId}\u0000${event.sequence}`;
}

function recordsEqual(left: SyncEventRecord, right: SyncEventRecord): boolean {
  if (
    left.streamId !== right.streamId ||
    left.eventId !== right.eventId ||
    left.authorId !== right.authorId ||
    left.sequence !== right.sequence ||
    left.previousAuthorEventId !== right.previousAuthorEventId ||
    left.payload.byteLength !== right.payload.byteLength
  ) {
    return false;
  }
  return left.payload.every((byte, index) => byte === right.payload[index]);
}

function cloneEvent(event: SyncEventRecord): SyncEventRecord {
  return Object.freeze({ ...event, payload: new Uint8Array(event.payload) });
}

export class InMemorySyncEventIndex {
  readonly #byId = new Map<string, SyncEventRecord>();
  readonly #byPosition = new Map<string, SyncEventRecord>();

  accept(event: SyncEventRecord, evidence: SyncAcceptanceEvidence): SyncAcceptResult {
    identifier(event.streamId, 'streamId');
    identifier(event.eventId, 'eventId');
    identifier(event.authorId, 'authorId');
    sequence(event.sequence, 'sequence');
    if (event.payload.byteLength < 1 || event.payload.byteLength > MAX_SYNC_EVENT_BYTES) {
      throw new Error('Sync event payload size is outside allowed bounds');
    }
    if (event.sequence === 1 && event.previousAuthorEventId !== null) {
      throw new Error('First author event cannot reference a predecessor');
    }
    if (event.sequence > 1 && event.previousAuthorEventId === null) {
      throw new Error('Later author event must reference a predecessor');
    }
    if (event.previousAuthorEventId !== null) {
      identifier(event.previousAuthorEventId, 'previousAuthorEventId');
    }
    if (!evidence.authenticated) throw new Error('Sync event is not authenticated');
    if (!evidence.authorized) throw new Error('Sync event is not authorized');

    const existingId = this.#byId.get(event.eventId);
    if (existingId) {
      if (recordsEqual(existingId, event)) return 'duplicate';
      throw new Error('Sync event ID conflicts with existing content');
    }
    const position = eventKey(event);
    if (this.#byPosition.has(position)) {
      throw new Error('Sync author sequence conflicts with an existing event');
    }

    const predecessor = this.#byPosition.get(
      eventKey({
        streamId: event.streamId,
        authorId: event.authorId,
        sequence: event.sequence - 1,
      }),
    );
    if (predecessor && event.previousAuthorEventId !== predecessor.eventId) {
      throw new Error('Sync event predecessor does not match the author chain');
    }
    const successor = this.#byPosition.get(
      eventKey({
        streamId: event.streamId,
        authorId: event.authorId,
        sequence: event.sequence + 1,
      }),
    );
    if (successor && successor.previousAuthorEventId !== event.eventId) {
      throw new Error('Sync event successor does not match the author chain');
    }

    const stored = cloneEvent(event);
    this.#byId.set(stored.eventId, stored);
    this.#byPosition.set(position, stored);
    return 'accepted';
  }

  summary(streamId: string): SyncSummary {
    identifier(streamId, 'streamId');
    const perAuthor = new Map<string, number[]>();
    for (const event of this.#byPosition.values()) {
      if (event.streamId !== streamId) continue;
      const sequences = perAuthor.get(event.authorId) ?? [];
      sequences.push(event.sequence);
      perAuthor.set(event.authorId, sequences);
    }
    if (perAuthor.size > MAX_SYNC_AUTHORS) throw new Error('Too many sync authors');
    const authors = [...perAuthor]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([authorId, sequences]) =>
        Object.freeze({
          authorId,
          ranges: compressSequences(sequences.sort((left, right) => left - right)),
        }),
      );
    return validateSyncSummary({ version: SYNC_SUMMARY_VERSION, streamId, authors });
  }

  eventsFor(requests: readonly SyncRangeRequest[]): readonly SyncEventRecord[] {
    validateSyncRequests(requests);
    const selected: SyncEventRecord[] = [];
    let bytes = 0;
    for (const request of requests) {
      for (let current = request.start; current <= request.end; current += 1) {
        const event = this.#byPosition.get(
          eventKey({ streamId: request.streamId, authorId: request.authorId, sequence: current }),
        );
        if (!event) continue;
        if (bytes + event.payload.byteLength > MAX_SYNC_RESPONSE_BYTES)
          return Object.freeze(selected);
        selected.push(cloneEvent(event));
        bytes += event.payload.byteLength;
      }
    }
    return Object.freeze(selected);
  }
}

function subtractRanges(
  remote: SyncSequenceRange,
  local: readonly SyncSequenceRange[],
): SyncSequenceRange[] {
  let pending: SyncSequenceRange[] = [{ ...remote }];
  for (const owned of local) {
    const next: SyncSequenceRange[] = [];
    for (const range of pending) {
      if (owned.end < range.start || owned.start > range.end) {
        next.push(range);
        continue;
      }
      if (owned.start > range.start) next.push({ start: range.start, end: owned.start - 1 });
      if (owned.end < range.end) next.push({ start: owned.end + 1, end: range.end });
    }
    pending = next;
  }
  return pending;
}

export function computeMissingSyncRequests(
  localInput: SyncSummary,
  remoteInput: SyncSummary,
): readonly SyncRangeRequest[] {
  const local = validateSyncSummary(localInput);
  const remote = validateSyncSummary(remoteInput);
  if (local.streamId !== remote.streamId)
    throw new Error('Cannot reconcile different sync streams');
  const localAuthors = new Map(local.authors.map((author) => [author.authorId, author.ranges]));
  const requests: SyncRangeRequest[] = [];
  let eventCount = 0;

  for (const author of remote.authors) {
    for (const remoteRange of author.ranges) {
      for (const missing of subtractRanges(remoteRange, localAuthors.get(author.authorId) ?? [])) {
        if (requests.length >= MAX_SYNC_REQUEST_RANGES || eventCount >= MAX_SYNC_REQUEST_EVENTS) {
          return Object.freeze(requests);
        }
        const allowed = Math.min(
          missing.end - missing.start + 1,
          MAX_SYNC_REQUEST_EVENTS - eventCount,
        );
        requests.push(
          Object.freeze({
            streamId: remote.streamId,
            authorId: author.authorId,
            start: missing.start,
            end: missing.start + allowed - 1,
          }),
        );
        eventCount += allowed;
      }
    }
  }
  return Object.freeze(requests);
}

function validateSyncRequests(requests: readonly SyncRangeRequest[]): void {
  if (requests.length > MAX_SYNC_REQUEST_RANGES) throw new Error('Too many sync request ranges');
  let eventCount = 0;
  for (const request of requests) {
    identifier(request.streamId, 'streamId');
    identifier(request.authorId, 'authorId');
    sequence(request.start, 'request start');
    sequence(request.end, 'request end');
    if (request.end < request.start) throw new Error('Invalid sync request range');
    eventCount += request.end - request.start + 1;
    if (eventCount > MAX_SYNC_REQUEST_EVENTS) throw new Error('Sync request exceeds event limit');
  }
}
