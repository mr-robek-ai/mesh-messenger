# User stories and acceptance themes

- As a new user, I create a local identity without contact details; private keys never enter ordinary preferences/database rows.
- As a seeker, I enter a server name and receive only reachable matches, then verify a fingerprint before requesting access.
- As an admin, I approve a request; no private metadata/key is disclosed before the coordinator-finalized event.
- As a member, I can distinguish direct, mesh-reachable, recently observed, and unknown availability.
- As a sender, I see stored, pending, forwarded, delivered, read, expired, or failed without treating a hop receipt as final delivery.
- As a private-channel participant, I know admins outside the participant set cannot decrypt the conversation.
- As a relay, my device stores bounded ciphertext with TTL and can evict relay data without deleting my own history.
- As a user with permissions/radios/background restrictions, I get a plain-language recovery action rather than silent failure.

Every story requires unit/simulator evidence first and physical-device evidence where it depends on radios, OS lifecycle, secure storage, or media.
