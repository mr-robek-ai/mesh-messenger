# Cryptography selection

Status: **Proposed, not integrated or audited.** Do not substitute bespoke primitives.

## Group messaging target

MLS RFC 9420 remains the target for group conversations because it defines authenticated membership changes, forward secrecy, and post-compromise security. MLS does not provide application authorization or solve concurrent administrative histories. A group advances through ordered proposals, commits, and epochs; the coordinator and synchronization layers must preserve those semantics across partitions and delayed delivery.

Official sources reviewed on 2026-11-27:

| Candidate          | Useful evidence                                                                                                                          | Blocking evidence                                                                                                                                                                   | Outcome                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| AWS Labs `mls-rs`  | Maintained RFC 9420 implementation; permissive MIT/Apache-2.0 licensing; upstream `mls-rs-uniffi` can generate Kotlin and Swift bindings | The wrapper is opinionated, pre-1.0, tied to an OpenSSL provider, has no supported packaged AAR/XCFramework path, and exposes signature secret bytes at its public wrapper boundary | **Preferred experimental spike candidate only**                             |
| OpenMLS            | Maintained RFC 9420 implementation with official vectors and permissive licensing                                                        | Upstream documents Android/iOS Rust targets as CI-built but unsupported and untested; it provides no maintained mobile binding                                                      | Retain as a reference/interoperability candidate, not the first integration |
| Signal `libsignal` | Mature Rust core with Java, Swift, and TypeScript bridges                                                                                | Upstream explicitly states that use outside Signal is unsupported and bridge APIs may change without notice; it is not a general MLS mobile integration                             | Rejected for this product integration                                       |

Sources: [RFC 9420](https://www.rfc-editor.org/rfc/rfc9420.html), [RFC 9750](https://www.rfc-editor.org/rfc/rfc9750.html), [`mls-rs`](https://github.com/awslabs/mls-rs), [`mls-rs-uniffi`](https://github.com/awslabs/mls-rs/tree/main/mls-rs-uniffi), [OpenMLS](https://github.com/openmls/openmls), and [`libsignal`](https://github.com/signalapp/libsignal).

## Required native spike

No cryptographic dependency is added to production code until a native-only `mls-rs` spike proves all of the following:

1. a reproducibly pinned Android arm64 build and package can be consumed by the Expo module;
2. official MLS vectors and an independent implementation interoperability test pass;
3. group state survives process restart and rejects stale, duplicate, and out-of-order commits;
4. private keys and raw MLS state never cross the React Native bridge or enter ordinary preferences/logs;
5. state mutations and encrypted persistence are atomic;
6. dependency provenance, license, binary size, native memory safety, and vulnerability posture are reviewed;
7. an iOS-compatible interface is designed, with compilation and device validation deferred to M8.

The upstream UniFFI wrapper is evidence that Kotlin/Swift bindings are possible, not an acceptable production boundary. The initial `experiments/mls-android` crate therefore exposes only scalar diagnostic status through a C ABI and uses the upstream-experimental RustCrypto provider solely to prove cross-compilation. A later production integration needs a reviewed provider plus a narrower native API using opaque handles and platform-protected wrapping keys.

Locked hosted run 46073611216 passed the isolated group flow, reordered delivery, in-process state write/reload, the pinned upstream RustCrypto provider vector suite, and Android ARM64/API 23 cross-compilation. This satisfies the first compile feasibility question only. It does not satisfy independent interoperability, real process restart, secure storage, runtime loading, third-party audit, or production-provider requirements.

## Pairwise messaging

Pairwise messaging still requires a maintained implementation of asynchronous establishment plus ratcheting. It must not be implemented by copying PQXDH/X3DH or Double Ratchet primitives into application code. The MLS spike does not automatically satisfy direct-message requirements; whether one-to-one MLS groups or a separately maintained pairwise protocol best fits offline delivery remains unresolved.

Invitation/fingerprint signatures and storage AEAD must come from a selected reviewed provider. Algorithm suites, canonical encoding, key separation labels, nonce rules, vectors, and crypto agility remain unresolved until the spike.

Nearby link encryption is defense in depth only. Diagnostic JSON and synthetic text are forbidden for sensitive content.
