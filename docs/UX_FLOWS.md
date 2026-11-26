# UX flows

## Identity and workspace

```mermaid
flowchart LR
  A[First launch] --> B[Name + optional avatar]
  B --> C[Generate local identity and keys]
  C --> D{Choose path}
  D --> E[Search by server name]
  D --> F[Scan invitation QR]
  D --> G[Create server explicitly]
  E --> H{Reachable matches?}
  H -->|yes| I[Compare fingerprint and request join]
  H -->|no| J[Retry / scan invite / create]
  I --> K[Pending until approved]
```

Search failure never creates a server automatically. Duplicate names render as distinct fingerprinted results.

## Messaging degradation

Compose is available offline. Send persists locally before scheduling transfer. UI says “Queued—waiting for a nearby path,” “Forwarded—recipient not yet confirmed,” or “Delivered” only after authenticated destination acknowledgement. Permissions and foreground limitations get actionable banners. Technical endpoint IDs and routing terms stay in developer diagnostics only.
