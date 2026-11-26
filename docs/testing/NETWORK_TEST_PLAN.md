# Network test plan

Simulator matrix: 2-peer discovery/connect/duplex; A-B-C with no A-C; store while C absent; partition/heal; packet loss/delay/duplication/reorder; restart with queue; TTL/hop exhaustion; malformed/oversize frame; per-peer flood/backpressure; interrupted chunks and resume.

Physical Android matrix repeats discovery and bidirectional bytes with internet disabled, permitted radios in airplane mode, 3+ phones, simultaneous links, screen lock, foreground/background, process kill, radio toggles, permission revocation, link loss/recovery, 1 MiB/15 MiB/100 MiB files, cancel/resume, and different OEM/OS versions. Capture app version/commit, device/OS/Play Services, permissions, exact steps, logs without secrets, and pass/fail artifacts.
