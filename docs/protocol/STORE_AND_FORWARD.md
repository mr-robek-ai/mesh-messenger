# Store and forward

Queue insertion and user-message persistence are transactional. An outgoing entry records packet ID, ciphertext reference, destination, next attempt, retry count, expiry, priority, and state. A relay entry stores only opaque packet bytes plus routing metadata.

Retries use capped exponential backoff with deterministic jitter in tests; new connectivity can trigger an earlier attempt. Hop success moves to `forwarded`, not `delivered`. Only an authenticated destination receipt marks delivered. Expired packets stop and surface honestly; failed storage never reports queued.

Backpressure rejects/defers low priority relay traffic before owned traffic, limits per-peer admission, and reserves control capacity. Restart reconciliation returns in-flight work to a safe pending state and idempotently handles late acknowledgements.

## Current implementation boundary

`MeshRouter` now has an in-memory bounded queue with packet and byte ceilings, per-peer concurrent-transfer limits, ingress exclusion, reconnect retry, and expiry. Deterministic tests prove B can retain an authenticated opaque A→C packet while C is absent and forward it when C connects. This is not durable: process restart loses the queue and seen set, and transport success is still only a hop acknowledgement. SQLite persistence, retry scheduling, destination acknowledgements, and crash recovery remain `M3-STORE-001`.
