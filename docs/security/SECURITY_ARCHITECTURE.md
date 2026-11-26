# Security architecture

Identity authentication, membership authorization, and conversation encryption are distinct. Transport encryption from Nearby protects a radio link but is not E2EE across relays. Production packets therefore carry reviewed protocol ciphertext and authenticated routing context regardless of transport.

Trust establishment uses identity fingerprints and QR/invitation bindings. Each conversation has an independent cryptographic context; server role grants no implicit private-channel/DM key. Private keys stay in native secure storage or are wrapped by non-exportable/hardware-backed keys where supported. Database/file keys are separate from messaging identity.

Security gates: no real user content enters native PoC before E2EE integration; release builds fail closed if SQLCipher/crypto provider is absent; parsers enforce budgets before allocation; logs use opaque correlation IDs; dependency provenance/licenses/advisories are reviewed before release.
