# Risk register

| ID   | Risk                                                                     | Likelihood/impact | Mitigation / trigger                                                                     |
| ---- | ------------------------------------------------------------------------ | ----------------- | ---------------------------------------------------------------------------------------- |
| R-01 | Nearby concurrency/range/background fails product need                   | High/Critical     | M2 before product expansion; evaluate Wi-Fi Aware/local TCP only on measured failure     |
| R-02 | Google Play services/analytics conflicts with privacy or device coverage | Medium/High       | document disclosure, capture network behavior, owner decision, alternate transport spike |
| R-03 | No maintained mobile MLS/ratchet integration                             | High/Critical     | M4 spike; do not custom-build crypto; revise scope/protocol transparently                |
| R-04 | Partitioned membership creates conflicting authority                     | Medium/Critical   | single coordinator epoch; freeze changes on absence                                      |
| R-05 | Background OS suspension breaks mesh availability                        | High/High         | foreground MVP, visible status, Android connected-device FGS tests; honest iOS limits    |
| R-06 | Flooding exhausts battery/storage                                        | High/High         | admission/rate/TTL/hop/per-peer quotas and relay eviction isolation                      |
| R-07 | Relay metadata enables traffic analysis                                  | High/Medium       | minimize/pad/batch/rotate hints; document residual leakage                               |
| R-08 | SQLCipher appears enabled but is not                                     | Medium/Critical   | `cipher_version` fail-closed native integration test                                     |
| R-09 | Attachment parser/file abuse                                             | Medium/High       | private streaming, encrypted names, MIME distrust, chunk/hash/size/quota validation      |
| R-10 | Coordinator permanently lost                                             | Medium/High       | messaging continues; sensitive operations freeze; future explicit recovery design        |
| R-11 | Linux-only work masks iOS incompatibility                                | High/High         | no iOS claims; reserve M8/macOS/devices and cross-platform vectors                       |
| R-12 | Scope overwhelms quality                                                 | High/High         | vertical slices, task dependencies, M2/M4 gates, defer M9                                |
