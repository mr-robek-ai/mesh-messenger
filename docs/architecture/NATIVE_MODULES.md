# Native module architecture

`@mesh/mesh-native` is an Expo module. Its Android adapter owns a `ConnectionsClient`, `P2P_CLUSTER` lifecycle, explicit connection verification, byte/file transfer events, and eventual foreground-service integration. The TypeScript layer maps native events to the generic transport contract.

The present Kotlin source implements advertise, discover, request, explicit accept/reject, disconnect, authentication digits, and bounded synthetic UTF-8 byte payloads. It has not compiled in this environment. File payloads, permission request UI, service lifecycle, persistent native queues, and failure normalization remain tasks.

Swift is a truthful unsupported placeholder. iOS implementation needs the Google Nearby Swift package, entitlements/capabilities, local-network/Bonjour declarations, Xcode signing, and Android↔iOS physical tests. Expo Go is never a supported runtime.
