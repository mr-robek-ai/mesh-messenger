# Authorization

Policy evaluation inputs are authenticated actor identity, finalized membership snapshot/sequence, operation, target, and server policy version. Owner can transfer ownership/manage admins/members/channels; admin capabilities are explicit policy flags; members access only authorized conversations. Private conversation participant sets override server administrative visibility.

Every sensitive command is checked before event creation and again when a remote event is applied. UI hiding is convenience only. Unknown policy versions fail closed. Coordinator validates actor authorization at the event's referenced prior state, preventing a removed admin from using a stale current view.

Tests must cover forged signatures, stale sequences, wrong coordinator epoch, admin self-escalation, conflicting transfer, removed actor, private-channel leakage, and replay.

## Current implementation boundary

`@mesh/core` now implements immutable membership snapshots and validates finalized add/remove/promote/demote/ownership/coordinator events against the prior snapshot. Actor and coordinator verification plus canonical event hashing are mandatory injected interfaces; tests use obvious fakes only. The engine rejects forged authentication, gaps, stale epochs, predecessor conflicts, wrong coordinators, prohibited admin operations, and coordinator removal/demotion before transfer. A maintained production cryptographic adapter and persisted event log remain blocked under `M4-SEC-001` and `M4-AUTH-001`.

The same package now provides one conversation access model for public channels, private channels, direct messages, and group direct messages. Public access is derived from the current membership snapshot; every private type requires explicit participants who are still server members. Owner or administrator role does not bypass the private participant set.

Private-conversation participant changes are implemented in `packages/core/src/participant.ts` as a separate coordinator-finalized hash chain. Private-channel changes require a current server owner or administrator; group-DM changes require the conversation creator in the MVP. Public-channel membership derives from the server and one-to-one DM participants are immutable. Accepted changes advance the participant epoch and enforce type-specific size/minimum rules.

Epoch advancement is only an authorization-domain signal. Production integration must couple the same finalized event atomically to the selected group cryptographic commit and durable persistence. Until `M4-SEC-001` and `M4-AUTH-001` are integrated, the injected signature verifier and event hash are test seams and removed participants are not cryptographically excluded from new content.

Channel creation is restricted to current owners and administrators. `packages/core/src/channel.ts` applies coordinator-finalized rename and archive events through a separate sequence/hash chain. Archive is terminal in the MVP and applies only to public/private channels. It prevents future domain mutations but does not claim to erase already distributed history. Signature and event-hash implementations remain injected integration seams.
