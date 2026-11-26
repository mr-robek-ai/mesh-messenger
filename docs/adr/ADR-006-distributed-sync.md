# ADR-006: Authenticated logs plus bounded reconciliation

**Status:** Proposed

## Context

Peers partition, reorder, duplicate, and reconnect; timestamps are untrusted for authority.

## Decision

Use immutable authenticated events, stable IDs, per-author sequences, dependency/epoch references, incremental range reconciliation, and idempotent projections.

## Considered alternatives

Full database replication; generic CRDT everywhere; last-write-wins; central event server.

## Rationale

Ordinary messages can converge while sensitive authorization uses stricter ordering.

## Advantages

Replay resistance, inspectable sync, selective replication.

## Disadvantages

Reconciliation/state compaction complexity.

## Risks

Unbounded logs and missing dependencies.

## Consequences

Security events follow ADR-008; packet/resource budgets apply before reconciliation.

## Validation requirements

Partition/reorder/restart/fuzz tests and storage-growth measurements.
