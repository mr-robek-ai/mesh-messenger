# MLS Android feasibility spike

Status: **experimental, isolated, not production security**.

This crate answers two narrow questions:

1. can pinned `mls-rs` and its RustCrypto provider compile as an Android ARM64 `cdylib`;
2. can the same code complete an Alice/Bob group join, reordered application-message delivery, and in-process state write/reload test on a Linux CI host.

It is not linked into the Expo application. The C ABI exposes only an ABI version and a self-test status code. Secrets, serialized MLS state, credentials, and plaintext are never returned. The test uses an in-memory provider and demonstration credentials, so it does not prove Keystore protection, durable restart safety, mobile runtime behavior, interoperability, or production security.

Pinned inputs:

- Rust MSRV: 1.82; CI toolchain: 1.91.1
- `mls-rs`: 0.58.0 / upstream tag commit `67fc7e2efbb96188bca9fd67c8a45699c7d71de7`
- `mls-rs-crypto-rustcrypto`: 0.24.0
- Android target: `aarch64-linux-android`, API 23
- `cargo-ndk`: 4.1.2

The upstream project labels RustCrypto experimental and states that `mls-rs` has not received a full third-party security audit. Passing this spike is therefore feasibility evidence only.

## Validation

Run host tests where Rust is available:

```bash
cargo test --manifest-path experiments/mls-android/Cargo.toml
```

The `MLS Android spike` GitHub workflow runs formatting, Clippy, host tests, the upstream RustCrypto provider vector suite from the exact pinned tag, and an Android ARM64 release cross-build. It uploads the `.so`, the spike lockfile, and the separately captured upstream vector-suite lockfile for evidence. Once captured, both lockfiles are committed and reused with `--locked`. An independent MLS interoperability suite and physical Android invocation remain required before M4-SEC-001 can be completed.
