# Decision log

ADRs in `docs/adr` are authoritative.

- 2026-11-26: Expo 58/RN 0.88 development builds; no Expo Go.
- 2026-11-26: Android first; iOS is interface/constraint preparation only.
- 2026-11-26: Nearby Connections `P2P_CLUSTER` experimental transport; simulator is reference behavior.
- 2026-11-27: Pin Nearby 19.3.0 for Expo SDK 58/Kotlin 2.2 compatibility after 19.5.1 failed metadata compatibility; hosted Android build passed.
- 2026-11-26: Conservative coordinator-serialized membership; ordinary messaging remains eventually consistent.
- 2026-11-27: MLS remains proposed for groups. AWS Labs `mls-rs`/UniFFI is the preferred native spike candidate; it is not accepted for production until Android packaging, vectors, restart/order handling, interoperability, and an opaque native key boundary are proven. OpenMLS remains a reference candidate; unsupported external `libsignal` use is rejected. No homemade fallback.
- 2026-11-26: StyleSheet is sufficient for the PoC; NativeWind is deferred to avoid nonessential dependency/setup during networking validation.
