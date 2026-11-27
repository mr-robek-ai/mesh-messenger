# Mesh Messenger

Experimental, offline-first mobile messaging over nearby peer-to-peer transports. The repository currently contains an Expo/React Native shell, deterministic multi-peer transport simulator, versioned packet codec, and a GitHub-built Android Nearby Connections module.

> Security status: **prototype only**. Authorization policy engines exist and are tested, but end-to-end encryption, production signatures, hardware-backed identity, durable encrypted storage, and production protocol review are not integrated. Never use this build for sensitive communication or emergency reliance.

## Quick start

Requirements: Node 22.13–24.x and pnpm 12.x.

```bash
pnpm install
pnpm check
pnpm mobile:start
```

The mobile app requires an Expo development build; Expo Go cannot load `MeshNative`. Android native builds additionally need JDK 17, Android Studio/SDK, platform tools, and a physical Google Play services device. See `docs/DEVELOPMENT_SETUP.md`.

## Cloud Android build

The manually triggered `Android development build` GitHub Actions workflow generates the Android project, compiles a debug APK on an x64 Ubuntu runner, and uploads it as the `mesh-messenger-android-debug` artifact. It validates compilation only; real Nearby Connections behavior still requires at least two physical Android devices.

```bash
gh workflow run android-build.yml
gh run watch
```

## Current proof

- Simulator discovery, connection, bidirectional bytes, loss, validation, and bounded A→B→C forwarding are covered by automated tests.
- Domain/protocol tests cover membership and conversation authorization, join requests, discovery/invitation boundaries, synchronization, queues/retention, protected message/attachment envelopes, history/unread state, and channel/participant lifecycles.
- Android Kotlin source implements Nearby advertising, discovery, version-aware permission preflight, explicit connection acceptance, authentication digits, normalized errors, and synthetic byte payloads using `P2P_CLUSTER`. The diagnostics screen drives the physical two-device flow while keeping it visibly separate from simulation.
- GitHub Actions run [46042952841](https://github.com/mr-robek-ai/mesh-messenger/actions/runs/46042952841) compiled the hardened native module and uploaded the debug APK. No physical-device radio test has run; this local Linux host has no Java/Android tooling or connected devices.

Start with `AGENTS.md` and `STATUS.md`. No project license has been selected.
