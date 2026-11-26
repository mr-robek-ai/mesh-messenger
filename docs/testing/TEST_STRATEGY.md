# Test strategy

The pyramid starts with pure domain/protocol tests, then deterministic network/storage/crypto integration, native build tests, emulator UI tests, and physical-device radio/lifecycle scenarios. Tests inject clocks, randomness, topology, loss, delay, duplication, restart, and capacity. Security boundary tests use hostile bytes and fail-closed assertions.

Evidence labels are mandatory: `unit`, `simulated`, `emulator`, `native-build`, or `physical-device`. CI runs formatting, lint, strict TypeScript, unit/simulator tests, and task validation. Native tests join CI after toolchain provisioning. A feature is not done if its platform acceptance is only mocked.
