# ADR-009: Encrypted manifest and chunked native files

**Status:** Proposed

## Context

Media exceeds safe JS memory and needs integrity, interruption recovery, privacy, and cache control.

## Decision

Encrypt metadata/content, stream app-private files natively, authenticate fixed chunks plus final digest, and download large content on demand.

## Considered alternatives

Base64/whole file over JS; monolithic Nearby file without app resume; public downloads directory.

## Rationale

Chunks provide bounded memory, verification and resume while manifests hide names/types.

## Advantages

Progress/cancel/resume and dedup potential.

## Disadvantages

Manifest/state/temp cleanup complexity and AEAD overhead.

## Risks

Disk exhaustion, parser/media vulnerabilities, orphan files.

## Consequences

Conservative initial limits; quota preflight; private temp-to-atomic promotion.

## Validation requirements

Tamper/interruption/restart/memory/quota tests on devices.
