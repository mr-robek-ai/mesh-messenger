# Synchronization architecture

Each author appends authenticated immutable events with per-author sequence; conversation reconciliation exchanges bounded summaries/ranges and requests missing IDs. Processing is idempotent: validate schema → authenticate → authorize against the referenced membership epoch → check replay/dedup → transactionally persist → update projections → schedule acknowledgement.

Membership is not a CRDT. One coordinator key/epoch serializes membership events through a hash chain. Admins may propose while partitioned; only coordinator-finalized events take effect. Coordinator transfer requires a finalized transfer event naming a successor and next epoch. If permanently lost, sensitive changes stop; recovery is a future explicitly social/cryptographic procedure, never an automatic competing coordinator.

Message content uses eventual consistency and deterministic duplicate suppression. Concurrent ordinary messages coexist; mutable features are deferred rather than solved by unsafe last-write-wins.

## Implemented reconciliation boundary

`packages/protocol/src/sync.ts` now provides canonical per-author sequence-range summaries, bounded missing-range calculation, capped response selection, and an in-memory event index. Mutation requires caller-supplied authenticated and authorized evidence. Duplicate events are idempotent; reused IDs, occupied author sequences, and inconsistent predecessor/successor links fail closed even when events arrive out of order.

Limits are currently 64 authors per summary, 128 ranges per author, 64 ranges and 512 events per request batch, 32 KiB per event payload, and 256 KiB per selected response. These protocol safety bounds are assumptions pending simulator and device measurement. The index is not persistent and the evidence booleans are an integration seam, not a cryptographic verifier. Durable transactional indexing belongs to `M3-STORE-001`; production authentication belongs to `M4-SEC-001` and `M4-AUTH-001`.

`packages/core/src/history.ts` adds the authorized local conversation projection over protected content references. It rejects reused IDs or author sequences with conflicting content, treats exact duplicates idempotently, retains concurrent authors, and calculates unread state from explicit message IDs rather than wall-clock cutoffs. Device timestamps supply deterministic display hints only; they do not establish authorization or causal order. The implementation is bounded in-memory state and does not satisfy restart persistence.
