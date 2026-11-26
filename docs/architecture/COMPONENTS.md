# Components

| Component               | Owns                                  | Must not own                    |
| ----------------------- | ------------------------------------- | ------------------------------- |
| Presentation            | forms, navigation, accessible status  | authorization or delivery truth |
| Application services    | use-case orchestration, transactions  | crypto primitives               |
| Domain/authorization    | roles, state machines, invariants     | SDK/platform calls              |
| Crypto adapter          | identity/session/group protocol state | membership policy decisions     |
| Protocol                | schemas, canonical bytes, limits      | transport lifecycle             |
| Routing/sync            | dedup, TTL, hops, reconciliation      | plaintext inspection at relays  |
| Persistence             | migrations, atomic queues, retention  | UI state                        |
| Native transport engine | discovery/connections/files/lifecycle | workspace authorization         |

Implemented today: presentation shell, core profile value, packet codec, simulator, clock, native Android source. Remaining component rows are contracts/design until their task is completed.
