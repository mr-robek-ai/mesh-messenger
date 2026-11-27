# Security limitations

- Current executable code has no E2EE, secure identity, encrypted persistence, or authorization; it is a synthetic PoC only.
- `mls-rs` is only an experimental spike candidate. Its RustCrypto provider passed an upstream vector suite and Android ARM64 cross-build in isolated CI, but no provider is integrated into the app. There is no Android runtime, iOS, independent interoperability, real restart, durable encrypted state, or production secure-key-boundary evidence yet.
- Nearby exposes proximity/timing/volume metadata and Google documents SDK usage analytics/device information collection.
- Name search is dictionary-enumerable unless protected by an invitation secret; even blinded designs leak queries to responsive peers.
- A compromised/unlocked participant endpoint can read/copy authorized plaintext and send valid malicious content.
- Removal protects future finalized epochs, not data already decrypted, and partitions delay convergence.
- Traffic padding cannot fully conceal group size, activity, attachment sizes, or movement.
- Availability cannot survive loss of every queued copy/path or permanent coordinator loss.
- SQLCipher availability must be actively queried; `PRAGMA key` alone can silently do nothing in a non-SQLCipher build.
- No formal audit, penetration test, or physical radio/security validation has occurred.
