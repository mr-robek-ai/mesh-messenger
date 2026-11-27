# Project status

Last updated: 2026-11-27 (Europe/Warsaw)

## Current position

- Milestone: M2 Android source build validated; physical radio validation remains externally blocked
- Active task: none; every remaining canonical task has an external or prerequisite blocker (25 DONE / 14 BLOCKED)
- Last completed engineering batch: Android Nearby hardening and hosted APK build, followed by the M4 secure-messaging provider feasibility review
- Next: install the debug APK on at least two physical Google Play services devices and resume M2-NET-003 radio validation; separately provision a Rust/Android toolchain for the native `mls-rs` spike in M4-SEC-001

## Repository health

- pnpm workspace, lockfile, CI, peer graph, and Expo 58 dependency compatibility are verified.
- CI includes a manually triggered x64 Ubuntu Android debug build that uploads an APK artifact; run 46042952841 passed on commit `f76d4ca`.
- Mobile shell includes persisted development-profile setup, honest workspace search, clearly separated simulated diagnostics, and physical Android Nearby controls.
- Simulator covers deterministic discovery, connection, bidirectional bytes, link loss, duplicate delivery, and A-B-C forwarding.
- Android module source targets the Expo-compatible Google Nearby Connections 19.3.0 pin and explicit authentication-code acceptance.

## Validation truth

- Host: Ubuntu 26.04; Node 24.21.0; npm 12.0.2; pnpm 12.4.2.
- `pnpm check`: PASS (format, lint, strict typecheck, 19 test files / 105 tests).
- `pnpm tasks:validate`: PASS (39 canonical tasks: 25 DONE / 14 BLOCKED); `pnpm peers check`: PASS.
- Expo dependency check: PASS; public config resolved for Android/iOS/web.
- Android Metro export: PASS for 1,162 modules with `--no-bytecode` to `/tmp`; Hermes bytecode is blocked because the host is aarch64 but Expo installed an x86-64 `hermesc`.
- `pnpm audit --audit-level high`: PASS after the Vitest 4.1.12 update; one moderate transitive `minimatch` advisory remains through Expo `@expo/fingerprint`.
- Local host is missing Java/JDK, Gradle, Android SDK, ADB, emulator command, and connected devices.
- Hosted Android build: PASS. GitHub Actions run 46042952841 completed Expo prebuild, compiled the hardened Kotlin native module and debug app, and uploaded `mesh-messenger-android-debug` (artifact ID 15221528725, 93,509,394-byte ZIP, expires 2026-12-04T17:49:58Z).
- iOS build: not attempted; Linux cannot run Xcode.
- Physical-device radio tests: none.

## Known blockers and decisions

- Hardware-dependent M2 exit criteria remain blocked.
- MLS remains proposed. `mls-rs`/UniFFI is the preferred experimental spike candidate, but Android packaging, opaque native key handling, vector/interoperability evidence, persisted restart safety, and offline commit ordering are unresolved. OpenMLS mobile targets and external `libsignal` use lack the required upstream support. Do not implement production encryption ad hoc.
- Nearby SDK collects usage analytics/device performance information according to Google documentation; privacy/product acceptability requires an owner decision and device verification.
- Development identity IDs now use Expo Crypto UUIDv4 and profile metadata uses SecureStore, but no cryptographic identity key exists. Secure identity and native persistence validation remain M4.
- Nearby 19.5.1 cannot compile under Expo SDK 58 because its Kotlin 2.4 metadata is newer than Expo's Kotlin 2.2 compiler. The module is compatibility-pinned to Nearby 19.3.0; revisit the pin with a future Expo upgrade.
- Mesh forwarding and bounded queue backpressure are process-memory simulation only; persistence, restart recovery, destination acknowledgements, and native multi-hop remain.
- No canonical task remains unblocked. The next M2 batch requires at least two physical Google Play services Android devices (plus ADB on the installation host); the M4 path requires a Rust/Android build environment and a deliberately narrow native `mls-rs` wrapper spike.
