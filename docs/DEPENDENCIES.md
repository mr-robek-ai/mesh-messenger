# Dependency baseline

Checked 2026-11-26. Exact versions are locked for reproducibility; upgrades require Expo compatibility check, changelog/license/advisory review, tests, and native rebuild.

| Dependency                  |          Version | Reason/constraint                                                 |
| --------------------------- | ---------------: | ----------------------------------------------------------------- |
| Expo SDK                    |          58.0.26 | stable SDK; targets RN 0.88 / React 19.3; min Node 22.13          |
| React Native                |           0.88.1 | Expo 58 target                                                    |
| React / React DOM           |           19.3.0 | Expo 58 compatibility check target line                           |
| Expo Router                 |          58.0.32 | typed file navigation                                             |
| Expo dev client             |          58.0.21 | custom native module runtime                                      |
| Expo Crypto                 |           58.0.9 | native secure random UUIDs; no messaging protocol implemented     |
| Expo SecureStore            |           58.0.3 | small local profile metadata; future wrapped-key integration      |
| Zustand                     |            5.1.0 | lightweight future view/application state only                    |
| Google Play services Nearby |           19.3.0 | Expo Kotlin 2.2 compatibility pin; Android PoC                    |
| TypeScript                  |            5.9.3 | Expo-compatible stable chosen over TS 7 pending ecosystem support |
| Vitest                      |           4.1.12 | deterministic tests; includes current security fixes              |
| ESLint / typescript-eslint  | 10.15.0 / 8.74.0 | supported ESLint 10-compatible lint line                          |
| pnpm                        |           12.4.2 | workspace/package lock                                            |

Expo SQLite is not installed. SQLCipher requires config plugin + prebuild and runtime `cipher_version` verification. SecureStore is installed for small development-profile metadata, but no private identity key exists yet and native behavior is unvalidated. OpenMLS is proposed research, not a dependency. Google's current Nearby 19.5.1 artifact uses Kotlin 2.4 metadata and failed under Expo SDK 58's Kotlin 2.2 compiler; hosted build 45906000024 validates the 19.3.0 pin.

The isolated `experiments/mls-android` crate pins `mls-rs` 0.58.0 and the experimental `mls-rs-crypto-rustcrypto` 0.24.0 provider. These are feasibility dependencies only: they are not linked into the application or accepted as production cryptography. CI pins Rust 1.91.1, `cargo-ndk` 4.1.2, Android API 23, and upstream tag commit `67fc7e2efbb96188bca9fd67c8a45699c7d71de7`. Both the spike resolution and the separately resolved upstream vector-suite workspace are committed as lockfiles and enforced with `--locked`.
