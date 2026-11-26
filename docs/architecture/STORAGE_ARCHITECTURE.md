# Storage architecture

Proposed mobile storage is Expo SQLite with SQLCipher enabled in a development/release build and verified at startup using `PRAGMA cipher_version`; unknown pragma success is not evidence. A random database key is wrapped by platform secure storage. Large encrypted attachments live in app-private files with authenticated chunk manifests.

The native synchronization engine will be the single durable queue writer. JS reads projections/dispatches commands over a typed bridge; it does not concurrently mutate queue tables. WAL, migrations, foreign keys, prepared statements, transactional outbox, and crash recovery are required.

Initial independent quotas: relay 512 MiB/72 h; attachment cache configurable; own history policy separate. Eviction order is expired relay → delivered relay → least-recent relay; it cannot target owned conversation rows. Uninstall/key loss can make ciphertext unrecoverable; backup/migration is post-MVP.

## Implemented retention boundary

`packages/storage/src/retention.ts` implements a pure deterministic eviction planner for three isolated domains: owned history, relay cache, and attachment cache. The provisional defaults are 512 MiB and 72 hours for relay data and 1 GiB for attachment cache. Relay selection removes expired records first, then delivered records, then least-recent records. Owned history has no automatic quota unless a separate explicit history limit is supplied.

This planner never deletes data itself. `M3-STORE-001` must apply a validated plan within the future single-writer encrypted-database transaction, recheck current sizes, and preserve crash consistency. Until that integration exists, the passing planner tests are not evidence of durable quota enforcement.
