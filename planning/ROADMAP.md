# Roadmap and critical path

```mermaid
flowchart LR
  M0[M0 definition] --> M1[M1 foundation]
  M1 --> M2[M2 real P2P PoC]
  M2 --> M3[M3 routing + durable queues]
  M2 --> M4[M4 identity + crypto + auth]
  M3 --> M5[M5 encrypted messaging]
  M4 --> M5
  M5 --> M6[M6 multimedia]
  M6 --> M7[M7 Android release gate]
  M7 --> M8[M8 iOS interoperability]
  M7 --> M9[M9 extensions]
```

Critical uncertainty is M2 physical transport, then M4 maintained cryptography. M3 simulator work proceeds while hardware is blocked, but durable storage follows native ownership validation. M5 cannot start production content until both routing persistence and crypto/authorization gates pass. M9 features stay out of the core path.
