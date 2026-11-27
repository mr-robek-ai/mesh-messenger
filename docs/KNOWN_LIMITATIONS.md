# Known limitations

- Android Kotlin source and the debug app compile on a GitHub-hosted x64 runner. No Java/SDK/ADB exists on this local host.
- No physical radio, airplane mode, multi-device, lifecycle, or file-transfer test has run.
- Swift Nearby transport is not implemented; iOS cannot be built on Linux.
- UI identity is nonpersistent and noncryptographic; simulator is process-memory only.
- The mesh router can store-and-forward in memory with bounded backpressure, but process restart loses queued packets and dedup state; no database, durable queues, server/membership flow, E2EE, attachments, media, or background service exists yet.
- Diagnostic native traffic is plain synthetic UTF-8 protected only by the SDK link; never use sensitive content.
- Accessibility is only baseline labels/touch sizing and has not had assistive-device testing.
- Dependency licenses/advisories and Google SDK telemetry behavior need formal review.
- Android JavaScript bundling passes with Hermes bytecode disabled; this aarch64 host received an x86-64 `hermesc`, so bytecode generation needs a compatible host or binary.
- The audit has no high/critical findings; one moderate `minimatch` advisory remains in Expo's build-time `@expo/fingerprint` path pending an upstream-compatible update.
