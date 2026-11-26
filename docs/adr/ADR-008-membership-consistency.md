# ADR-008: Coordinator-serialized membership

**Status:** Accepted

## Context

Partitioned admins can issue conflicting promotions/removals/transfers; availability cannot safely override authority.

## Decision

One authenticated coordinator key/epoch serializes a hash-chained membership log. Admins propose; coordinator finalizes. Messaging continues during coordinator absence, but sensitive changes wait.

## Considered alternatives

Multi-master LWW; CRDT roles; quorum consensus; owner-online requirement.

## Rationale

Conservative safety is understandable and implementable for small groups.

## Advantages

Single valid authority history and deterministic validation.

## Disadvantages

Reduced administrative availability and difficult permanent-loss recovery.

## Risks

Coordinator compromise/loss or delayed removal in partitions.

## Consequences

No silent fork resolution; transfer advances epoch atomically; recovery remains a documented limitation.

## Validation requirements

Partition/conflict/stale-actor/transfer/loss tests and cryptographic coupling to group epochs.
