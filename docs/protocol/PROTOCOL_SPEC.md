# Protocol specification (draft v1)

All inbound bytes are untrusted. A frame has a small canonical header and opaque authenticated payload. Current code uses bounded JSON only for diagnostics; production encoding (likely deterministic CBOR or protobuf) is unresolved and needs test vectors.

Required header fields: protocol version, packet ID, type, source routing hint, destination scope, creation/expiry hints, hop limit/count, payload length, and crypto-suite/epoch references. Maximum control frame is 32 KiB; hop limit maximum is 8. Unknown required versions/types fail closed. Parsers reject duplicate/unknown critical fields, invalid lengths, unsafe integers, expired packets, and non-canonical security objects.

Protocol namespaces: handshake/transport diagnostics, synchronization, encrypted application message, attachment manifest/chunk control, membership event, and acknowledgement. Relay-visible fields are minimized. Production signatures/AEAD authenticate canonical headers needed for routing and ciphertext; no sensitive names or filenames appear outside ciphertext.
