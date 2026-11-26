# Membership protocol

Server authorization is an append-only coordinator chain `(serverId, coordinatorEpoch, sequence, previousHash)`. Owner bootstrap is sequence zero. Admins sign proposals; the current coordinator validates policy and signs one finalized event. Clients reject gaps, wrong prior hashes, invalid signatures, unauthorized actors, stale epochs, and conflicting events at one sequence.

Join states are pending, approved, rejected, expired, cancelled. A pending request contains requester identity/fingerprint and bounded proof, but receives no private state. Approval couples the finalized membership event to the cryptographic add/epoch operation. Removal similarly couples authorization finalization to group key update; partitioned removed users may retain old data and may see traffic until the new epoch reaches that partition, a documented availability/security limit.

Ownership/coordinator transfer names the successor key and next epoch in one finalized event. Permanent coordinator loss freezes sensitive operations; normal messaging within valid epochs continues.

`@mesh/core` now implements the join-request lifecycle and rate-limit policy. Approval consumes an authorized finalized membership event ID; it does not independently grant membership. Pending, rejected, expired, or cancelled requests therefore confer no server access or private state.
