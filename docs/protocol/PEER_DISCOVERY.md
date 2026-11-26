# Peer discovery

Nearby advertising announces a random rotating discovery token and protocol capability, never server names or identity keys in plaintext. A user-entered normalized server name derives a name-probe only after rate-limited active search; because dictionary attacks remain possible, this is discovery privacy—not invitation security. Invitation secrets/QRs use high entropy and bind server ID + fingerprint + expiry/policy.

```mermaid
sequenceDiagram
  participant S as Seeker
  participant P as Nearby peer
  S->>P: rotating capability + blinded/name probe
  P-->>S: match token + server ID fingerprint hint
  S->>P: connection request
  S<->>P: compare transport authentication digits
  S->>P: signed join request
```

Responses are padded/bounded where practical, rate-limited per rotating peer hint, and disclose no channel/member/history/key data. Exact private discovery construction remains unresolved pending cryptographic review.

## Implemented domain boundary

`packages/core/src/server.ts` now separates the mutable server display name from stable server ID, public identity material, and fingerprint. Explicit creation initializes owner/coordinator membership; duplicate names remain distinct. Invitation validation requires an authenticated server ID/fingerprint binding, expiry, and at least 32 bytes of secret material.

The same module normalizes a user-entered name and delegates probe construction to an injected deriver. Only bounded nonce and probe bytes leave that boundary. No hash construction has been selected or implemented: name probes remain vulnerable to dictionary enumeration, and the injected test deriver is not production discovery security. Rate limiting is supplied by the existing join/request policy layer; padding and a reviewed probe construction remain unresolved work tied to `M4-SEC-001`.
