# Native module architecture

`@mesh/mesh-native` is an Expo module. Its Android adapter owns a `ConnectionsClient`, `P2P_CLUSTER` lifecycle, explicit connection verification, byte/file transfer events, and eventual foreground-service integration. The TypeScript layer maps native events to the generic transport contract.

The present Kotlin source implements advertise, discover, request, explicit accept/reject, disconnect, authentication digits, and bounded synthetic UTF-8 byte payloads. It exposes an OS-version-aware permission preflight and rejects radio operations when permissions are absent. The TypeScript boundary normalizes stable public error codes, and the diagnostic UI supports the complete synthetic two-device handshake. GitHub Actions run 45906000024 compiled the earlier adapter and debug app on an x64 Ubuntu runner; the hardened adapter still requires a hosted native rebuild and physical radio validation. File payloads, foreground-service lifecycle, and persistent native queues remain tasks.

Swift is a truthful unsupported placeholder. iOS implementation needs the Google Nearby Swift package, entitlements/capabilities, local-network/Bonjour declarations, Xcode signing, and Android↔iOS physical tests. Expo Go is never a supported runtime.
