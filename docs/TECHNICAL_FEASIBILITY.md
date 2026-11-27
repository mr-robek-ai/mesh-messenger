# Technical feasibility

Research checked 2026-11-27. “Documented” is not experimental proof.

## Nearby Connections

- Google documents fully offline peer discovery/data exchange over Bluetooth/BLE/Wi-Fi; bytes (32 KiB), file, and stream payloads; full-duplex connections; and Android/iOS interoperability. `P2P_CLUSTER` supports M-to-N within radio range at lower bandwidth. Sources: https://developers.google.com/nearby/connections/overview, https://developers.google.com/nearby/connections/strategies, https://developers.google.com/nearby/
- Android requires Google Play services and version-dependent dangerous permissions; denial stops advertising/discovery. Google's current artifact table lists `play-services-nearby:19.5.1`, but the project intentionally pins `19.3.0`: the GitHub build proved that `19.5.1` contains Kotlin 2.4 metadata incompatible with Expo SDK 58's Kotlin 2.2 compiler. Re-evaluate this pin when Expo's Kotlin toolchain advances. Sources: https://developers.google.com/nearby/connections/android/get-started, https://developers.google.com/android/guides/setup, https://developers.google.com/android/guides/releases
- File completion is reported by transfer update, not initial receive callback; resumable offset APIs exist but app semantics require tests. Source: https://developers.google.com/nearby/connections/android/exchange-data
- Google says Nearby SDK usage analytics collect discovery/connection performance and device model/country/build/package data, user-controlled through Google usage diagnostics. This is a privacy/product risk. Source: https://developers.google.com/nearby/connections/overview
- Swift package support is documented with Xcode 14+, Wi-Fi capabilities/entitlements and Bonjour/local-network configuration as applicable. Source: https://developers.google.com/nearby/connections/swift/get-started

Unverified: real offline/airplane behavior, maximum simultaneous links, OEM compatibility, throughput, file resume across restart, SDK behavior without Play Services, telemetry network attempts, Android↔iOS behavior, and background survival. All need physical devices.

## Expo/storage/platform

- Expo SDK 58 targets RN 0.88 / React 19.3 and minimum Node 22.13. Custom native code requires development builds; local/standalone Expo modules support Kotlin/Swift. Sources: https://docs.expo.dev/versions/latest/, https://docs.expo.dev/workflow/customizing/
- Expo SQLite 58 documents SQLCipher on Android/iOS/macOS, unavailable in Expo Go, and warns unsupported `PRAGMA key` may silently do nothing; runtime `PRAGMA cipher_version` is mandatory. Source: https://docs.expo.dev/versions/latest/sdk/sqlite/
- Expo SecureStore 58.0.3 maps Android to Keystore-encrypted SharedPreferences and iOS to Keychain; it is not sole truth for irreplaceable data and has backup/biometric caveats. Installed and config-resolved 2026-11-26; native restart/backup behavior remains untested. Source: https://docs.expo.dev/versions/v58.0.0/sdk/securestore/
- Expo Crypto 58.0.9 supplies native-backed asynchronous random bytes and UUIDv4 generation. It is installed only for identifier randomness; it is not the messaging crypto protocol. Source checked 2026-11-26: https://docs.expo.dev/versions/v58.0.0/sdk/crypto/
- Android 12+ restricts background foreground-service starts; connected-device service has type/permission prerequisites. Sources: https://developer.android.com/develop/background-work/services/fgs/troubleshooting, https://developer.android.com/develop/background-work/services/fgs/service-types
- iOS normally suspends background apps and grants only limited modes/time. Sources: https://developer.apple.com/documentation/xcode/configuring-background-execution-modes, https://developer.apple.com/documentation/uikit/extending-your-app-s-background-execution-time

## Cryptography

- MLS RFC 9420 defines group epochs advanced by ordered proposals and commits. RFC 9750 separates MLS from application authentication/delivery services; neither document solves this product's authorization or partition-conflict policy. Sources: https://www.rfc-editor.org/rfc/rfc9420.html, https://www.rfc-editor.org/rfc/rfc9750.html
- AWS Labs `mls-rs` is the leading **experimental** integration candidate. Upstream includes `mls-rs-uniffi` for Kotlin/Swift generation and uses MIT OR Apache-2.0 licensing. The current wrapper is pre-1.0, uses an OpenSSL crypto provider, exposes secret bytes through its wrapper API, and is not shipped as a supported Android AAR or iOS XCFramework. The project therefore built a narrower diagnostic-only C ABI instead of adopting that wrapper. Sources: https://github.com/awslabs/mls-rs, https://github.com/awslabs/mls-rs/tree/main/mls-rs-uniffi
- OpenMLS implements RFC 9420, but upstream describes Android/iOS Rust targets as unsupported and CI-built rather than tested, and it offers no maintained mobile binding. It remains useful for vectors and interoperability. Source: https://github.com/openmls/openmls
- Signal's `libsignal` has mobile bridges, but its official README says outside use is unsupported and bridge APIs may change without notice. It is not selected. Source: https://github.com/signalapp/libsignal

Experimental result (2026-11-27): locked hosted run https://github.com/mr-robek-ai/mesh-messenger/actions/runs/46073611216 passed project host tests, the pinned upstream RustCrypto provider vector suite, and an Android ARM64/API 23 `cdylib` cross-build. The 2,650,904-byte ELF has SHA-256 `8130056a72b47b3acfb392afcd7b91b55bdba4289131e1e3a41dc0ac4f479979`. This proves compilation, not Android execution or production security.

Packaging result (2026-11-28): hosted run https://github.com/mr-robek-ai/mesh-messenger/actions/runs/46078276327 compiled the Kotlin JNI bridge and complete debug APK. Inspection of the packaged stripped AArch64 ELF proved both scalar JNI exports remained present. Physical invocation was not performed.

Unverified: production provider selection, AAR/Gradle packaging, Android runtime loading, Keystore-wrapped state, real process-restart safety, official/independent interoperability in the final wrapper, native memory behavior, and iOS integration. Production E2EE remains blocked until these are demonstrated.

Conclusion: Android Nearby PoC is technically plausible but not validated. Production secure messaging remains contingent on physical transport experiments and a maintained mobile cryptographic implementation spike.
