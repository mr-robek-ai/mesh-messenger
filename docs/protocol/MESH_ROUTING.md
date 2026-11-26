# Mesh routing

Initial routing is bounded controlled flooding: accept only validated ciphertext packets; discard seen IDs; deliver locally if addressed; forward to eligible connected neighbors except ingress when TTL/hop/quota permit. Seen IDs persist across restart for at least packet lifetime. Per-peer queues use fair scheduling and byte/packet ceilings.

```mermaid
stateDiagram-v2
  [*] --> Received
  Received --> Dropped: invalid / duplicate / expired / quota
  Received --> LocalDelivery: destination matches
  Received --> RelayQueued: forwardable
  RelayQueued --> Forwarded: neighbor accepts hop
  RelayQueued --> Expired: TTL/hop exhausted
  Forwarded --> RelayQueued: alternate eligible path
```

Packet IDs are unpredictable and authenticated; dedup does not trust ID alone before authentication. Route learning and gossip optimization are deferred until measurements justify complexity.

## Ingress admission

`MeshRouter` now applies per-peer packet and byte admission before parsing or authentication. Provisional defaults are 256 packets and 1 MiB per peer per 10-second injected-clock window, with at most 128 tracked peer windows. A disconnect/reconnect does not reset an active window. Rate-limit drops have a separate diagnostic counter from malformed or unauthenticated packets.

These defaults are unmeasured and require physical-device battery, throughput, and legitimate-burst testing. The bounded LRU peer table prevents unbounded accounting memory but permits rotating peer identifiers to obtain new windows after eviction; radio jamming and sufficiently large Sybil sets remain residual availability threats.
