# Key management

Key classes: long-term identity authentication; device credential; server coordinator; per-conversation protocol state; database master key; attachment content keys; ephemeral transport/session material. They use distinct purposes and derivation contexts.

Creation uses OS CSPRNG inside native/reviewed crypto code. Long-term private material is stored in Android Keystore/iOS Keychain or encrypted under those facilities; ordinary SQLite/preferences contain public keys, opaque handles, and wrapped blobs only. Expo SecureStore is suitable for small wrapping secrets but not large irreplaceable protocol state without tested recovery/error handling.

Rotation occurs on membership change, protocol schedule, or compromise response. Deleted members get no new epoch secrets; old plaintext cannot be revoked. Backups, identity migration, multi-device, and recovery are post-MVP and disabled rather than implemented insecurely. Loss of sole keys can mean permanent data loss and must be communicated.
