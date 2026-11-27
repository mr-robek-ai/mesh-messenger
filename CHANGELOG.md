# Changelog

All notable changes are recorded here. This project has no release yet.

## Unreleased

- Added an isolated, non-production `mls-rs` Android feasibility crate and hosted workflow for group-flow tests, upstream provider vectors, and ARM64 cross-compilation without exposing cryptographic state through the FFI boundary.
- Added a debug-only scalar JNI bridge and diagnostics control for packaging and invoking the isolated MLS feasibility self-test without exposing keys, state, or message content.
- Initialized Expo 58 monorepo, deterministic transport simulator, mobile shell, and Android Nearby PoC source.
- Added M0 architecture/security/protocol documentation and canonical task registry.
- Added authentication-gated, TTL/hop-bounded multi-hop forwarding with deterministic A-B-C tests.
- Added bounded in-memory store-and-forward, delayed-peer forwarding, expiry, queue byte/packet limits, and per-peer transfer concurrency.
- Added transactional queue/delivery state domain and coordinator-serialized membership authorization policy.
- Added deterministic network fault injection, join request/rate-limit policy, and unified conversation access control.
- Added bounded attachment manifests, minimal relay envelopes, and deterministic verified-chunk resume state.
- Added bounded per-author synchronization summaries, missing-range reconciliation, and an idempotent event index.
- Added bounded opaque message envelopes and destination-bound authenticated receipt contracts distinct from hop receipts.
- Added stable server identities, authenticated invitation validation, and an opaque private name-probe derivation boundary.
- Added an authorized member-directory projection with conservative partition-aware reachability states.
- Added persisted development-profile hydration, secure random UUIDs, and an honest workspace-search landing in the mobile shell.
- Added isolated deterministic relay, attachment-cache, and explicitly opted-in owned-history retention planning.
- Added bounded per-peer ingress packet/byte admission before mesh packet parsing and authentication.
- Added authenticated, bounded local conversation-history and explicit unread-state projection.
- Added coordinator-serialized private-channel/group-DM participant changes and conversation epoch advancement.
- Restricted channel creation to owner/admin and added coordinator-serialized rename/terminal archive lifecycle.
- Added an authorized bounded conversation-list projection with unread, archive, and local activity state.
- Added Android-version-aware Nearby permission preflight, normalized native errors, bounded physical diagnostics logging, explicit authentication-digit acceptance, and two-device synthetic message controls.
