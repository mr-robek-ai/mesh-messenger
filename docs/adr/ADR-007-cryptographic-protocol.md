# ADR-007: Established messaging protocols only

**Status:** Proposed

## Context

The product needs async pairwise and group E2EE, forward secrecy, post-compromise security, removals, and offline delivery.

## Decision

Evaluate maintained MLS (OpenMLS candidate) for groups and maintained Signal-protocol-style implementation for pairwise sessions. Never assemble primitives into a custom production protocol.

## Considered alternatives

One server-wide symmetric key; static sealed boxes; custom Ed25519/X25519/XChaCha construction; transport encryption only.

## Rationale

Reviewed protocols model state/key evolution that primitives alone do not.

## Advantages

Defined security goals and test-vector ecosystem.

## Disadvantages

FFI, state ordering, delivery-service adaptation, size and licensing work.

## Risks

No suitable maintained mobile library; MLS commit conflicts under partitions.

## Consequences

Production messaging is blocked until M4 spike succeeds; synthetic PoC remains visibly insecure.

## Validation requirements

Android compile, official vectors, restart/out-of-order/interop tests, dependency review, external security review; update status only with evidence.
