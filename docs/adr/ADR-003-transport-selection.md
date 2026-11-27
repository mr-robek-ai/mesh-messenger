# ADR-003: Nearby Connections as experimental first transport

**Status:** Proposed

## Context

The MVP needs offline discovery, multiple nearby peers, bytes, and files without implementing radio stacks.

## Decision

Spike Google Nearby Connections with `P2P_CLUSTER`; always retain deterministic simulator and transport abstraction. Expo SDK 58 builds use Nearby 19.3.0 because the current 19.5.1 artifact requires a newer Kotlin metadata reader.

## Considered alternatives

Wi-Fi Aware, BLE custom protocol, Wi-Fi Direct, local TCP/Bonjour, WebRTC.

## Rationale

Official docs describe offline Android/iOS interop, M-to-N cluster topology, and file/stream payloads.

## Advantages

Unified radio abstraction and simpler PoC.

## Disadvantages

Google Play services dependency, documented analytics, opaque medium choice, lower cluster bandwidth.

## Risks

OEM/background/concurrency/privacy failures and non-Play devices.

## Consequences

No product lock-in: application protocol owns identity/E2EE/routing. SDK telemetry must be disclosed/reviewed.

## Validation requirements

Two/three-device offline, airplane mode, simultaneous links, files, lifecycle, OEM matrix, and network/telemetry observation before acceptance.
