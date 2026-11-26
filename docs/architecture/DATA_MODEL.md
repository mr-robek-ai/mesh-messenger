# Data model

```mermaid
erDiagram
  USER_IDENTITY ||--o{ DEVICE : owns
  SERVER ||--o{ MEMBERSHIP_EVENT : orders
  SERVER ||--o{ CONVERSATION : contains
  CONVERSATION ||--o{ PARTICIPANT : authorizes
  CONVERSATION ||--o{ MESSAGE : contains
  MESSAGE ||--o{ ATTACHMENT : references
  MESSAGE ||--o{ DELIVERY_RECEIPT : receives
  PACKET ||--o| RELAY_ENTRY : cached_as
```

Stable IDs are random/cryptographic bytes rendered safely; display names are mutable labels. Security-sensitive membership events contain server ID, coordinator epoch, monotonic sequence, prior-event hash, operation, actor/subject keys, and signature. Messages have immutable IDs, author sequence, conversation epoch, ciphertext reference, created hint, expiry, and authenticated header. Device time is display/expiry input, never sole authorization order.

Relay entries and owned message history use separate tables/quotas. Attachment metadata (name, media type, size, chunk hashes, content hash) is encrypted inside the conversation; routing sees only bounded opaque IDs and necessary size/expiry fields.

## Implemented directory projection

`packages/core/src/directory.ts` projects finalized membership roles, authenticated identity-profile inputs, and local peer observations into the member directory. Only a current member may request the projection. Status is deliberately one of directly reachable, mesh reachable, recently observed, or unknown; it is never a global online/offline claim. The default fresh window is 30 seconds and recent window is five minutes, both provisional policy inputs pending device testing.

Observations outside the recent window expose neither reachability nor an old timestamp. Future observations, ambiguous profiles, and missing current-member profiles fail closed. Persisting authenticated profiles and peer observations remains storage/synchronization work.
