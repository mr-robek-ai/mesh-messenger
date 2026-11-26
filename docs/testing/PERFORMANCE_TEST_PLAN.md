# Performance test plan

Measure p50/p95 discovery, connection, direct and multi-hop delivery, reconnection; throughput for each payload class; delivery success under churn/loss; duplicate suppression; memory/CPU; database/relay growth; and battery over fixed foreground/background scenarios. Record raw samples, warm-up, device temperature/power state, cohort/topology, payload sizes, and tool versions.

Initial budgets to validate, not claims: control parsing under bounded frame size; UI responsive during transfer; relay never exceeds configured quota; large media never materialized wholly in JS; routing work proportional to admitted packets/neighbors. No participant maximum or throughput target is accepted until hardware data exists.
