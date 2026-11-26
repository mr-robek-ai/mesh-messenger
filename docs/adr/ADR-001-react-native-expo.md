# ADR-001: React Native with Expo development builds

**Status:** Accepted

## Context

Cross-platform UI and shared domain code are valuable, while nearby networking requires native Kotlin/Swift.

## Decision

Use React Native 0.88 through Expo SDK 58, Expo Router, strict TypeScript, Expo Modules API, and custom development builds. Use StyleSheet during PoC.

## Considered alternatives

Native-only Android/iOS; Flutter; bare React Native; Expo Go.

## Rationale

Expo modules preserve native access with productive shared UI. Expo Go cannot load custom modules.

## Advantages

Shared product code, typed native bridge, reproducible Expo compatibility line.

## Disadvantages

Prebuild/native upgrade coupling and JS/native boundary complexity.

## Risks

Expo/RN upgrade churn; native package incompatibility.

## Consequences

Core security/network/persistence stays outside React components. Every native change requires rebuilding the development client.

## Validation requirements

Frozen install, Android build, navigation smoke test, module autolinking, release-build rehearsal.
