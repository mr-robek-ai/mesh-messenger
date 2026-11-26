# Cryptography selection

Status: **Proposed, not integrated or audited.** Do not substitute bespoke primitives.

MLS RFC 9420 is the leading group-conversation candidate because it defines authenticated group membership, forward secrecy, and post-compromise security. OpenMLS 0.8.1 is maintained, but its documented tested targets do not establish Android/iOS support; Rust FFI, secure state persistence, binary size, licensing, and interop require a spike. MLS assumes authentication/delivery services and ordered commits; the coordinator/membership layer must supply these semantics over the mesh.

Pairwise messaging will evaluate a maintained library implementing PQXDH/X3DH-style asynchronous establishment plus Double Ratchet, not copy the specifications into custom code. Invitation/fingerprint signatures and storage AEAD must come from the selected reviewed library/provider. Algorithm suite, canonical encoding, key separation labels, nonce rules, test vectors, and crypto agility are unresolved until the spike.

Nearby link encryption is defense in depth only. Diagnostic JSON and synthetic text are forbidden for sensitive content.
