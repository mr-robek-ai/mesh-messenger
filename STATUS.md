# Project status

Last updated: 2026-11-28 (Europe/Warsaw)

## Current position

- Milestone: M2 Android source build validated; physical radio validation remains externally blocked
- Active task: none; M4-SEC-001 returned to BLOCKED after completing all host/packaging work available without hardware or an accepted production provider (25 DONE / 14 BLOCKED)
- Last completed engineering batch: debug-only MLS scalar JNI bridge, diagnostics UI, full APK build, and packaged native-symbol verification
- Next: install the diagnostic APK on a physical ARM64 Android device and run the scalar self-test; independently design an interoperability harness and production-provider decision

## Repository health

- pnpm workspace, lockfile, CI, peer graph, and Expo 58 dependency compatibility are verified.
- CI includes a manually triggered x64 Ubuntu Android debug build that uploads an APK artifact; run 46042952841 passed on commit `f76d4ca`.
- Mobile shell includes persisted development-profile setup, honest workspace search, clearly separated simulated diagnostics, and physical Android Nearby controls.
- Simulator covers deterministic discovery, connection, bidirectional bytes, link loss, duplicate delivery, and A-B-C forwarding.
- Android module source targets the Expo-compatible Google Nearby Connections 19.3.0 pin and explicit authentication-code acceptance.
- An isolated, non-production `experiments/mls-android` crate now exercises group join, reordered delivery, and in-process state reload without exposing secrets across its deliberately tiny C ABI. It is not linked into the app.
- A debug-only scalar JNI bridge and explicit diagnostics button compile in the complete APK. The `.so` remains absent from ordinary/release source sets and is injected only by the MLS diagnostic workflow.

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
- MLS Android spike: PASS in locked GitHub Actions run 46073611216. Formatting, Clippy, two project host tests, the pinned upstream RustCrypto provider vector suite, and Android ARM64/API 23 release cross-compilation succeeded. Artifact `mls-android-spike-arm64` (ID 15234186699) expires 2026-12-04; the 2,650,904-byte `.so` SHA-256 is `8130056a72b47b3acfb392afcd7b91b55bdba4289131e1e3a41dc0ac4f479979`.
- MLS diagnostic APK: PASS in GitHub Actions run 46078276327. Expo prebuild and full Gradle `assembleDebug` succeeded; the packaged stripped AArch64 ELF exports `nativeAbiVersion` and `nativeSelfTest`. Artifact `mls-android-spike-arm64` (ID 15236890760, 95,371,567-byte ZIP) expires 2026-12-04. Source ELF SHA-256 is `eb7f3e21ef496a590fffe6e6e88056d225a741ebd62d71c56ff031cb80239d4a`; packaged ELF SHA-256 is `1c576869653426c14a38f5ee462a55dd9b635fbf1119cd2f660b43fc5bae3d75`.

## Known blockers and decisions

- Hardware-dependent M2 exit criteria remain blocked.
- MLS remains proposed. The current `mls-rs` spike deliberately bypasses the broad UniFFI wrapper and exposes scalar diagnostics only. Its RustCrypto provider is upstream-labeled experimental. Android packaging is proven, but physical JNI execution, a production provider, opaque durable key handling, independent vector/interoperability evidence, real restart safety, and offline commit ordering remain unresolved. Do not implement production encryption ad hoc.
- Nearby SDK collects usage analytics/device performance information according to Google documentation; privacy/product acceptability requires an owner decision and device verification.
- Development identity IDs now use Expo Crypto UUIDv4 and profile metadata uses SecureStore, but no cryptographic identity key exists. Secure identity and native persistence validation remain M4.
- Nearby 19.5.1 cannot compile under Expo SDK 58 because its Kotlin 2.4 metadata is newer than Expo's Kotlin 2.2 compiler. The module is compatibility-pinned to Nearby 19.3.0; revisit the pin with a future Expo upgrade.
- Mesh forwarding and bounded queue backpressure are process-memory simulation only; persistence, restart recovery, destination acknowledgements, and native multi-hop remain.
- M4-SEC-001 no longer depends on M2 radio validation, but all remaining acceptance work requires physical Android execution, independent implementation coordination, or a production-provider decision. The next M2 batch still requires at least two physical Google Play services Android devices plus ADB.
