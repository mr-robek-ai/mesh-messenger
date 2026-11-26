# ADR-012: Future web client through reusable core

**Status:** Proposed

## Context

A browser client is desirable but browser radio/storage/background APIs cannot replace native Nearby capabilities.

## Decision

Keep protocol/domain packages portable where practical and add a future WebRTC/local-network transport; do not weaken native MVP for browser parity.

## Considered alternatives

PWA-first; mandatory signaling/backend; no web planning.

## Rationale

Transport abstraction preserves reuse without constraining current feasibility.

## Advantages

Shared schemas/domain/test vectors and optional future reach.

## Disadvantages

Some platform adapters and storage/crypto remain separate.

## Risks

WebRTC discovery needs signaling and browser key/storage semantics differ.

## Consequences

Web is M9 and may require optional infrastructure disclosed as such.

## Validation requirements

Threat model, browser capability spike, cross-platform vectors, and no mandatory service regression.
