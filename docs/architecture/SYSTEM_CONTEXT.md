# System context

```mermaid
flowchart LR
  U[Member] --> APP[Mobile app]
  APP <-->|authenticated encrypted packets| P[Nearby member devices]
  P <-->|ciphertext relay| R[Intermediate devices]
  APP --> KS[Android Keystore / iOS Keychain]
  APP --> DB[(Local encrypted database/files)]
  APP -. optional SDK implementation .-> GPS[Google Play services Nearby]
```

Trust boundaries exist at the UI-to-domain command boundary, native bridge, every radio peer, packet decoder, attachment file, local OS storage, and third-party SDK. There is no mandatory cloud service. Google Play services is a local transport implementation with documented analytics and availability constraints, not a trusted authorization or E2EE layer.
