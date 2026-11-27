# Security test plan

Required suites: invalid/unknown wire versions; length/allocation boundaries; signature/AEAD corruption; replay and duplicate IDs; stale/wrong membership sequence/epoch; forged owner/admin; removed-member new-epoch denial; unauthorized private participant; malicious attachment name/type/chunk/hash; quota/flood/battery safeguards; database without SQLCipher; key-store loss/biometric changes; log scan for secrets/plaintext.

Use published protocol vectors plus project interop vectors. Fuzz native/TypeScript decoders with memory/time budgets. Security review gates M4/M7; critical findings block release. Current tests cover only diagnostic schema bounds/hops, not cryptographic security.

The `MLS Android spike` workflow additionally runs an isolated Alice/Bob group flow, reordered delivery, in-process group-state write/reload, the pinned upstream RustCrypto provider vector suite, an Android ARM64 cross-build, a complete debug APK build, and packaged JNI symbol verification. These are feasibility tests, not an independent security audit or physical-device proof. M4 still requires physical JNI invocation, independent MLS interoperability vectors, durable encrypted restart tests, malformed-state tests, and a reviewed production crypto provider.
