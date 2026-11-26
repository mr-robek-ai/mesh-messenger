# Message lifecycle

```mermaid
stateDiagram-v2
  [*] --> StoredLocally
  StoredLocally --> PendingTransfer
  PendingTransfer --> Forwarded: hop receipt
  Forwarded --> PendingTransfer: alternate/retry
  PendingTransfer --> Delivered: destination receipt
  Forwarded --> Delivered: destination receipt
  Delivered --> Read: recipient read receipt
  StoredLocally --> Expired
  PendingTransfer --> Expired
  PendingTransfer --> Failed: permanent local error
```

State is monotonic for user-visible certainty, except internal retry scheduling. Transport callbacks never produce `Delivered`. Receipts bind message ID, recipient/device or group policy, conversation epoch, and signature/MAC. Read receipts are optional privacy policy and can be disabled later.

## Current implementation boundary

`@mesh/storage` implements this transition model, bounded attempts, deterministic capped exponential retry with injected jitter, expiry, and a transactional repository contract. Its in-memory adapter proves ordering, rollback, and defensive opaque-payload handling but is not durable. Authenticated receipt verification is represented as a required boundary input until the selected cryptographic library supplies the production verifier.

`packages/protocol/src/message.ts` now provides the matching wire-domain boundary. It validates a versioned relay envelope containing only an opaque destination scope, epoch/suite references, lifetime, message ID, and bounded ciphertext. A destination receipt must bind the message ID, destination scope, conversation epoch, and lifetime before an injected authenticator can accept it. Hop acceptance has a separate shape and cannot be passed off as destination delivery.

The 24 KiB ciphertext limit is provisional and keeps encrypted messages below the current 32 KiB control-frame ceiling. This module does not encrypt, decrypt, sign, or verify cryptography; the suite label and authenticator callback are explicit integration seams for `M4-SEC-001`, not a test-only crypto substitute.
