# ADR-010: Foreground-first connectivity

**Status:** Accepted

## Context

Android foreground services are restricted and iOS normally suspends arbitrary background apps.

## Decision

MVP networking initially requires foreground presence and displays that limitation. Evaluate Android connected-device foreground service after core radio proof; never promise continuous iOS mesh.

## Considered alternatives

Immediate always-on service; abusing audio/location modes; cloud push/background transport.

## Rationale

Honest foreground behavior is safer than unsupported persistence or policy abuse.

## Advantages

Lower battery/policy risk and simpler PoC.

## Disadvantages

Reduced delayed-delivery opportunity.

## Risks

Product value may depend on background encounters.

## Consequences

Lifecycle is native-owned; UI clearly reports background limitation.

## Validation requirements

Screen lock/background/process kill/OEM battery tests and store-policy review.
