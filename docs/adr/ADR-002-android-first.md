# ADR-002: Android-first delivery

**Status:** Accepted

## Context

The development host is Linux and Android exposes the first candidate transport; iOS requires Apple tooling/hardware.

## Decision

Validate Android through M7, while keeping transport/domain interfaces platform-neutral. Implement/validate iOS in M8.

## Considered alternatives

Parallel platforms; iOS first; shared UI only until both transports exist.

## Rationale

This attacks radio feasibility early without making unsupported iOS claims.

## Advantages

Fastest native feedback once Android tools/devices exist; focused matrix.

## Disadvantages

Cross-platform issues arrive later.

## Risks

Android assumptions leak into shared layers.

## Consequences

Swift placeholder is not completion; wire vectors and capability interfaces remain portable.

## Validation requirements

Architecture review for platform imports; later physical Android↔iOS interop.
