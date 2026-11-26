# Security test plan

Required suites: invalid/unknown wire versions; length/allocation boundaries; signature/AEAD corruption; replay and duplicate IDs; stale/wrong membership sequence/epoch; forged owner/admin; removed-member new-epoch denial; unauthorized private participant; malicious attachment name/type/chunk/hash; quota/flood/battery safeguards; database without SQLCipher; key-store loss/biometric changes; log scan for secrets/plaintext.

Use published protocol vectors plus project interop vectors. Fuzz native/TypeScript decoders with memory/time budgets. Security review gates M4/M7; critical findings block release. Current tests cover only diagnostic schema bounds/hops, not cryptographic security.
