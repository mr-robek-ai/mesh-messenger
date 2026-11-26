# ADR-004: Native-owned networking engine

**Status:** Accepted

## Context

React lifecycle/JS execution cannot guarantee radio sessions, streaming files, or background queue safety.

## Decision

Use an Expo module whose native engine owns transport lifecycle and later durable networking queues; expose typed commands/events/capabilities.

## Considered alternatives

JS-only SDK wrapper; React component hooks owning sessions; duplicate JS/native queue writers.

## Rationale

Native ownership matches OS lifecycle and avoids large payloads crossing JS memory.

## Advantages

Stable lifecycle, streaming, future foreground service.

## Disadvantages

More Kotlin/Swift code and bridge testing.

## Risks

Event loss, concurrency races, native crash surface.

## Consequences

UI sends commands and reads projections; endpoint IDs never become domain identities.

## Validation requirements

Autolinking/build, process/lifecycle tests, event ordering, thread-safety and crash recovery.
