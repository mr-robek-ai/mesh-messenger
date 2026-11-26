# Milestones and exit criteria

- **M0 Product/architecture:** consistent requirements, feasibility, threat model, protocols, 12 ADRs, risks/tasks. Initial documents exist; revisit after experiments.
- **M1 Foundation:** reproducible install, strict checks, tests, app shell, native scaffold. Awaiting dependency/check evidence.
- **M2 P2P PoC:** simulator plus compiled Nearby advertise/discover/connect/bytes/files and physical 2/3-device/lifecycle matrix. Hardware-blocked.
- **M3 Mesh/store-forward:** bounded A-B-C routing, durable queues, restart, dedup, expiry, ack truth and quotas in simulator then devices.
- **M4 Identity/security/servers:** secure local keys, reviewed crypto library, verified invitations, serialized membership and hostile authorization tests.
- **M5 Core messaging:** four conversation types, E2EE text/history/sync/delivery/unread; relays see ciphertext.
- **M6 Multimedia:** encrypted image/video/voice streaming with integrity/resume/policies.
- **M7 Android release readiness:** security/performance/battery/accessibility/device evidence and reproducible release; no critical open finding.
- **M8 iOS:** Swift implementation and physical Android↔iOS interoperability in supported Apple environment.
- **M9 Post-MVP:** calls/PTT, internet assist, web/desktop, multi-device, backup, advanced routing/moderation.
