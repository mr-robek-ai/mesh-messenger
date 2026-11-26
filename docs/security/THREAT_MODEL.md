# Threat model (STRIDE)

## Assets and boundaries

Assets: identity/group private keys, membership authority, plaintext/content metadata, local history, availability, and user trust in fingerprints. Boundaries: radios/peers, native bridge, packet/file parsers, database/files, OS key store, QR/import, and third-party dependencies.

| STRIDE                 | Example                      | Primary control                                                | Residual risk                               |
| ---------------------- | ---------------------------- | -------------------------------------------------------------- | ------------------------------------------- |
| Spoofing               | user/server/MITM             | signed identity, invite/fingerprint, transport code comparison | users may skip verification                 |
| Tampering              | packet/admin event/file      | canonical signature/AEAD, hash chain, chunk authentication     | compromised endpoint can author valid abuse |
| Repudiation            | disputed admin action        | signed immutable membership audit                              | message deniability policy differs          |
| Information disclosure | relay/admin reads DM         | per-conversation E2EE, encrypted metadata/storage              | traffic timing/size/proximity leak          |
| Denial of service      | flood/storage/battery/parser | permission gate, quotas, rate limits, bounded parsing/TTL      | nearby jammer or many Sybils                |
| Elevation              | member forges admin/remove   | coordinator sequence + policy validation                       | coordinator/device compromise               |

In scope: passive observers, malicious relays/peers/members, replay, malformed input, resource abuse, lost/stolen storage, supply chain review. Partially mitigated: traffic analysis, radio jamming, compromised unlocked endpoints, screenshots/copied plaintext, permanently partitioned removal. Out of scope: nation-state endpoint exploitation and guaranteed deletion/availability. Revisit at every protocol/native milestone.
