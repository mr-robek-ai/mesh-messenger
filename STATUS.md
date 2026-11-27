# Project status

Last updated: 2026-11-27 (Europe/Warsaw)

## Current position

- Milestone: M2 Android source build validated; physical radio validation remains externally blocked
- Active task: M4-SEC-001 — isolated `mls-rs` Android feasibility spike (25 DONE / 1 IN_PROGRESS / 13 BLOCKED)
- Last completed engineering batch: Android Nearby hardening and hosted APK build, followed by the M4 secure-messaging provider feasibility review
- Next: validate debug-only JNI exports and APK packaging in hosted CI, then run the scalar self-test on a physical ARM64 Android device and add independent interoperability evidence; physical Nearby validation remains independently blocked

## Repository health

- pnpm workspace, lockfile, CI, peer graph, and Expo 58 dependency compatibility are verified.
- CI includes a manually triggered x64 Ubuntu Android debug build that uploads an APK artifact; run 46042952841 passed on commit `f76d4ca`.
- Mobile shell includes persisted development-profile setup, honest workspace search, clearly separated simulated diagnostics, and physical Android Nearby controls.
- Simulator covers deterministic discovery, connection, bidirectional bytes, link loss, duplicate delivery, and A-B-C forwarding.
- Android module source targets the Expo-compatible Google Nearby Connections 19.3.0 pin and explicit authentication-code acceptance.
- An isolated, non-production `experiments/mls-android` crate now exercises group join, reordered delivery, and in-process state reload without exposing secrets across its deliberately tiny C ABI. It is not linked into the app.
- Source for a debug-only scalar JNI bridge and explicit diagnostics button is prepared. The `.so` remains absent from ordinary/release source sets and will be injected only by the MLS diagnostic workflow.

## Validation truth

- Host: Ubuntu 26.04; Node 24.21.0; npm 12.0.2; pnpm 12.4.2.
- `pnpm check`: PASS (format, lint, strict typecheck, 19 test files / 105 tests).
- `pnpm tasks:validate`: PASS (39 canonical tasks: 25 DONE / 1 IN_PROGRESS / 13 BLOCKED); `pnpm peers check`: PASS.
- Expo dependency check: PASS; public config resolved for Android/iOS/web.
- Android Metro export: PASS for 1,162 modules with `--no-bytecode` to `/tmp`; Hermes bytecode is blocked because the host is aarch64 but Expo installed an x86-64 `hermesc`.
- `pnpm audit --audit-level high`: PASS after the Vitest 4.1.12 update; one moderate transitive `minimatch` advisory remains through Expo `@expo/fingerprint`.
- Local host is missing Java/JDK, Gradle, Android SDK, ADB, emulator command, and connected devices.
- Hosted Android build: PASS. GitHub Actions run 46042952841 completed Expo prebuild, compiled the hardened Kotlin native module and debug app, and uploaded `mesh-messenger-android-debug` (artifact ID 15221528725, 93,509,394-byte ZIP, expires 2026-12-04T17:49:58Z).
- iOS build: not attempted; Linux cannot run Xcode.
- Physical-device radio tests: none.
- MLS Android spike: PASS in locked GitHub Actions run 46073611216. Formatting, Clippy, two project host tests, the pinned upstream RustCrypto provider vector suite, and Android ARM64/API 23 release cross-compilation succeeded. Artifact `mls-android-spike-arm64` (ID 15234186699) expires 2026-12-04; the 2,650,904-byte `.so` SHA-256 is `8130056a72b47b3acfb392afcd7b91b55bdba4289131e1e3a41dc0ac4f479979`.

## Known blockers and decisions

- Hardware-dependent M2 exit criteria remain blocked.
- MLS remains proposed. The current `mls-rs` spike deliberately bypasses the broad UniFFI wrapper and exposes scalar diagnostics only. Its RustCrypto provider is upstream-labeled experimental; Android packaging, a production provider, opaque durable key handling, independent vector/interoperability evidence, real restart safety, and offline commit ordering remain unresolved. Do not implement production encryption ad hoc.
- Nearby SDK collects usage analytics/device performance information according to Google documentation; privacy/product acceptability requires an owner decision and device verification.
- Development identity IDs now use Expo Crypto UUIDv4 and profile metadata uses SecureStore, but no cryptographic identity key exists. Secure identity and native persistence validation remain M4.
- Nearby 19.5.1 cannot compile under Expo SDK 58 because its Kotlin 2.4 metadata is newer than Expo's Kotlin 2.2 compiler. The module is compatibility-pinned to Nearby 19.3.0; revisit the pin with a future Expo upgrade.
- Mesh forwarding and bounded queue backpressure are process-memory simulation only; persistence, restart recovery, destination acknowledgements, and native multi-hop remain.
- M4-SEC-001 is now independently actionable through hosted CI; its former dependency on physical M2 radio validation was removed because cryptographic library feasibility can be tested in isolation. The next M2 batch still requires at least two physical Google Play services Android devices plus ADB.
