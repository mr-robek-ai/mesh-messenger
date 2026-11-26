# Product requirements

## Problem and users

Travelers, event groups, remote teams, and temporary private communities need familiar messaging when no usable internet path exists. Each device is both client and, with explicit bounded policy, encrypted carrier.

## MVP outcomes

Users create a device-local cryptographic identity; discover a named workspace only after actively searching; verify its fingerprint/invitation; request membership; and use public/private channels, DMs, group DMs, text, image, video, and voice messages. Authorized coordinators serialize membership changes. Messages queue, relay, expire, deduplicate, and report honest delivery state.

## Privacy and safety requirements

Search must not become a browseable directory. A name is not a secret. Private metadata/content is E2EE per conversation context; relays receive ciphertext only. Admin role does not imply private-conversation access. Input, disk, bandwidth, battery, hop count, retries, and cache are bounded. The app states that it is not an emergency system.

## Initial constraints and measures

- Android first, foreground operation acceptable until background tests pass.
- Target cohort 5–30 is a hypothesis, not a capacity claim.
- Relay default assumption: 512 MiB / 72 hours; own history is a separate eviction domain.
- Automatic video download off; bounded image/voice download on.
- Success is measured by reproducible device scenarios, delivery correctness, no duplicate user messages, and explicit resource ceilings—not synthetic throughput claims.
