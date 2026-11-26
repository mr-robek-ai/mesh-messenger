# ADR-005: Local-first encrypted storage

**Status:** Proposed

## Context

No central database exists; history, membership, and queues must survive restarts on each device.

## Decision

Use SQLite/SQLCipher for structured state, app-private encrypted files for attachments, and platform secure storage to wrap small key material.

## Considered alternatives

AsyncStorage, unencrypted SQLite, Realm, fully native custom store, cloud database.

## Rationale

SQLite supports transactions/migrations and Expo documents SQLCipher support in development builds.

## Advantages

Offline transactions, mature tooling, selective replication.

## Disadvantages

Native configuration and key/recovery complexity.

## Risks

Silent non-SQLCipher build; corrupt migration; key loss.

## Consequences

Fail closed on missing `cipher_version`; one writer; separate relay/history quotas.

## Validation requirements

Device cipher verification, at-rest inspection, restart/crash/migration/quota tests.
