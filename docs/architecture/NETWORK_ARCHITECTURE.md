# Network architecture

The transport contract exposes advertise/discover/connect/disconnect, connection events, bytes/files, capabilities, and shutdown. Nearby `P2P_CLUSTER` is proposed for multiple in-range connections; it does not provide application multi-hop. The routing layer floods eligible opaque packets to connected neighbors except the ingress peer, subject to dedup ID, TTL, hop limit, per-peer quotas, congestion window, and destination acknowledgement.

```mermaid
flowchart LR
  A[A no C link] <-->|Nearby| B[relay B]
  B <-->|Nearby later| C[C]
  A -. encrypted packet .-> B
  B -. bounded store-forward .-> C
  C -. signed/E2EE delivery ack .-> B
  B -. relay ack .-> A
```

Control byte payloads stay below the SDK 32 KiB limit. Attachments use file/chunk paths with an encrypted manifest. Endpoint IDs are ephemeral transport handles and never identity.
