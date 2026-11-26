# Project status

Last updated: 2026-11-26 (Europe/Warsaw)

## Current position

- Milestone: cross-cutting pre-native implementation complete; M2 critical path is externally blocked
- Active task: none; all 39 canonical tasks are either DONE (25) or BLOCKED (14)
- Last completed: M5-PROJECTION-001 authorized conversation-list projection
- Next: resolve external Android tooling/hardware and maintained-crypto prerequisites, then resume M2-NET-003 → M4-SEC-001/M4-STORE-001 critical path

## Repository health

- pnpm workspace, lockfile, CI, peer graph, and Expo 58 dependency compatibility are verified.
- CI includes a manually triggered x64 Ubuntu Android debug build that uploads an APK artifact; its first remote run is pending.
- Mobile shell includes persisted development-profile setup, honest workspace search, and clearly labeled simulated diagnostics.
- Simulator covers deterministic discovery, connection, bidirectional bytes, link loss, duplicate delivery, and A-B-C forwarding.
- Android module source targets Google Nearby Connections 19.5.1 and explicit authentication-code acceptance.

## Validation truth

- Host: Ubuntu 26.04; Node 24.21.0; npm 12.0.2; pnpm 12.4.2.
- `pnpm check`: PASS (format, lint, strict typecheck, 18 test files / 98 tests).
- `pnpm tasks:validate`: PASS (39 canonical tasks: 25 DONE / 14 BLOCKED); `pnpm peers check`: PASS.
- Expo dependency check: PASS; public config resolved for Android/iOS/web.
- Android Metro export: PASS for 1,156 modules with `--no-bytecode` to `/tmp`; Hermes bytecode is blocked because the host is aarch64 but Expo installed an x86-64 `hermesc`.
- `pnpm audit --audit-level high`: PASS after the Vitest 4.1.12 update; one moderate transitive `minimatch` advisory remains through Expo `@expo/fingerprint`.
- Missing: Java/JDK, Gradle, Android SDK, ADB, emulator command, connected devices.
- Android build: not attempted; prerequisites absent.
- iOS build: not attempted; Linux cannot run Xcode.
- Physical-device radio tests: none.

## Known blockers and decisions

- Hardware-dependent M2 exit criteria remain blocked.
- MLS/OpenMLS mobile FFI and offline commit ordering are unresolved; do not implement production encryption ad hoc.
- Nearby SDK collects usage analytics/device performance information according to Google documentation; privacy/product acceptability requires an owner decision and device verification.
- Development identity IDs now use Expo Crypto UUIDv4 and profile metadata uses SecureStore, but no cryptographic identity key exists. Secure identity and native persistence validation remain M4.
- Kotlin source is uncompiled and may require API adjustments discovered by the first Gradle build.
- Mesh forwarding and bounded queue backpressure are process-memory simulation only; persistence, restart recovery, destination acknowledgements, and native multi-hop remain.
- No canonical task remains unblocked. The next meaningful implementation batch requires JDK 17, Android SDK/ADB/Gradle, at least two physical Google Play services Android devices, and a maintained crypto candidate that can be compiled/tested in that environment.
