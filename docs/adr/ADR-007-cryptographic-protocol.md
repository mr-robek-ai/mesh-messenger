# ADR-007: Established messaging protocols only

**Status:** Proposed

## Context

The product needs async pairwise and group E2EE, forward secrecy, post-compromise security, removals, and offline delivery.

## Decision

Use MLS as the proposed group protocol and evaluate AWS Labs `mls-rs` through a native-only Android spike. This selects a spike candidate, not a production library. OpenMLS remains a reference/interoperability candidate. Reject `libsignal` for integration because its upstream project does not support outside use and does not promise stable bridge APIs.

Evaluate a separately maintained Signal-protocol-style implementation, or justified one-to-one MLS groups, for pairwise sessions. Never assemble primitives into a custom production protocol.

## Considered alternatives

OpenMLS; `libsignal`; one server-wide symmetric key; static sealed boxes; custom Ed25519/X25519/XChaCha construction; transport encryption only.

## Rationale

Reviewed protocols model state/key evolution that primitives alone do not.

## Advantages

Defined security goals and test-vector ecosystem.

## Disadvantages

Rust/UniFFI/OpenSSL packaging, secret-state boundary design, state ordering, delivery-service adaptation, binary size, and supply-chain work.

## Risks

`mls-rs-uniffi` is pre-1.0 and not distributed as a supported mobile artifact; its current wrapper exposes raw secret-key bytes and hardcodes an OpenSSL provider. MLS commit conflicts under partitions remain an application-layer risk. A failed spike may force reevaluation without weakening security requirements.

## Consequences

Production messaging remains blocked until the M4 spike compiles on Android, passes official vectors and restart/ordering tests, and establishes an opaque native secret boundary. No MLS dependency is added to the JavaScript workspace yet; the synthetic PoC remains visibly insecure.

## Validation requirements

Pinned Android arm64 compile, official vectors, restart/out-of-order/duplicate/interoperability tests, atomic encrypted persistence, opaque native key handling, dependency review, and external security review. iOS compilation remains an M8 requirement. Update status only with evidence.

## Validation evidence

On 2026-11-27, locked hosted run 46073611216 passed an isolated RustCrypto-based group join/message flow, reordered delivery, in-process state write/reload, the pinned upstream provider vector suite, and Android ARM64/API 23 cross-compilation. The experimental ABI returns scalar diagnostic status only. The ADR remains **Proposed** because production provider selection, independent interoperability, runtime loading, real restart, secure persistence, and external review are unresolved.
