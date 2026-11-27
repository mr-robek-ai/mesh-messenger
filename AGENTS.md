# Repository instructions

## Mission and stage

Build a decentralized, local-first mobile messenger that works without mandatory internet, accounts, or a central server. Android is first; iOS interfaces stay compatible but iOS claims require Xcode and devices. Current stage is M2: the Android PoC compiles in GitHub Actions, while radio behavior awaits physical-device validation.

## Read order

1. `STATUS.md`
2. `planning/ROADMAP.md`
3. `planning/tasks/tasks.json` (canonical task status)
4. Relevant architecture/protocol/security docs and ADRs

## Invariants

- Do not call a transport acknowledgement end-to-end delivery.
- Do not expose plaintext conversation content or keys to relay nodes.
- Never identify servers by display name; stable IDs and verified fingerprints are required.
- Authorization is validated in domain/native boundaries, never only in UI.
- Security-sensitive membership changes are serialized by one authenticated coordinator epoch; messaging may continue during coordinator absence.
- Treat all radio, protocol, QR, file, and database input as untrusted and bounded.
- Do not use wall-clock timestamps as authority ordering.
- One writer owns each durable queue/database transaction; JS and native must not race as independent writers.
- Mock/simulator evidence is never radio evidence. Emulator evidence is never physical radio evidence.
- Experimental traffic is synthetic until reviewed E2EE is integrated.
- No analytics, cloud backend, hardcoded keys, or plaintext secret logging.

## Structure

- `apps/mobile`: Expo Router UI; presentation only.
- `packages/core`: domain types/services.
- `packages/protocol`: bounded versioned wire schema.
- `packages/networking`: transport contracts/simulator.
- `packages/testing`: deterministic clock and future fault harness.
- `modules/mesh-native`: Expo native module, Kotlin first, Swift placeholder.
- `docs`, `planning`: decisions and canonical work records.

## Workflow and commands

Set one task `IN_PROGRESS`, implement/test/document it, record evidence, then use `DONE` only when every acceptance criterion is proven. Hardware criteria remain `BLOCKED` without devices.

```bash
pnpm install
pnpm format
pnpm check
pnpm tasks:validate
pnpm mobile:start
pnpm mobile:android
```

TypeScript is strict. Prefer immutable domain values, injected clocks/randomness, exhaustive unions, explicit limits, and narrowly scoped modules. Kotlin/Swift native code owns radio lifecycle and should expose typed events, not SDK details. Update `STATUS.md` after every meaningful batch and add an ADR for durable cross-cutting changes.

## Definition of done

Code compiles/typechecks in available environments, lint and relevant tests pass, malformed input and resource bounds are tested, documentation/task evidence is current, and platform claims match actual evidence. Security, native build, or physical-device acceptance criteria cannot be waived.
