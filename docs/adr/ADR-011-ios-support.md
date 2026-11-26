# ADR-011: iOS prepared, validated later

**Status:** Accepted

## Context

Product is cross-platform but this environment lacks Xcode/signing/hardware and iOS background policies differ.

## Decision

Keep shared schemas/contracts and module surface Apple-compatible; perform real Swift implementation/interop in M8 on macOS.

## Considered alternatives

Claiming generated Swift support; Android-only architecture; cloud build without devices.

## Rationale

Preparation prevents avoidable lock-in while evidence standards prevent false claims.

## Advantages

Clear boundary and future interop path.

## Disadvantages

Late platform-specific discovery.

## Risks

Nearby Swift capabilities/background/FFI divergence.

## Consequences

Swift placeholder reports unsupported; iOS tasks remain blocked.

## Validation requirements

Xcode build/sign, permissions/entitlements, two iOS devices, Android↔iOS protocol/file/crypto vectors.
