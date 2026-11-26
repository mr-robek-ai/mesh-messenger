# Architecture

The system is a local-first event and message engine behind a transport-neutral UI. React components issue application commands and observe read models; they do not own radio sessions, authorization, crypto state, or durable queues. Native code owns long-lived transport lifecycle. One persistence boundary serializes queue/event transactions.

```mermaid
flowchart TB
  UI[Expo Router presentation] --> APP[Application services]
  APP --> DOMAIN[Domain + authorization]
  APP --> SYNC[Sync / routing engine]
  DOMAIN --> CRYPTO[Reviewed crypto adapter]
  SYNC --> PROTO[Versioned protocol]
  SYNC --> STORE[(SQLite / encrypted files)]
  SYNC --> T[Transport interface]
  T --> SIM[Deterministic simulator]
  T --> NATIVE[Expo native module]
  NATIVE --> NEARBY[Nearby Connections]
```

Invariants are in `AGENTS.md`. Dependency direction points inward: platform adapters depend on contracts; domain code has no React Native imports. The current implementation proves the simulator boundary, not the future database/crypto layers.
