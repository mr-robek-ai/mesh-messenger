# Attachment transfer

An encrypted manifest contains attachment ID, encrypted filename/type/dimensions, plaintext size, chunk size/count, whole-file digest, per-chunk digest, and conversation crypto reference. Relay-visible control contains only opaque ID, ciphertext size, expiry, and routing necessities.

Initial assumptions: image 15 MiB, voice 25 MiB, video 100 MiB, 256 KiB encrypted chunks; these are product limits awaiting device measurement. Downloads default on-demand for video. Receivers preflight quota, stream to a private temporary file, authenticate every chunk and final digest, then atomically promote. Resume uses verified missing chunk indices. Cancellation deletes temporary ciphertext according to policy. No whole large file crosses the JS bridge.

## Implemented protocol boundary

`packages/protocol/src/attachment.ts` implements the versioned, bounded manifest and deterministic resume state. It validates exact chunk counts, per-chunk SHA-256 declarations, the final ciphertext digest declaration, expiry, provisional media limits, duplicate resume indices, and finalization order. Its relay envelope deliberately exposes only the opaque attachment ID, ciphertext size, expiry, and schema version.

This implementation validates integrity metadata and transfer state; it does not encrypt files, authenticate the manifest, stream native files, reserve disk quota, or persist partial downloads. SHA-256 detects accidental or declared-digest mismatches but is not a substitute for the future conversation authenticated-encryption protocol. Those capabilities remain part of `M6-MEDIA-001` and cannot be considered complete until native and cryptographic integration plus device tests succeed.
