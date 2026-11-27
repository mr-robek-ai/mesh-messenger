# Device test matrix

No physical devices tested yet.

The debug artifact from GitHub Actions run 46078276327 adds one required check on every ARM64 Android test device: open Diagnostics, run **Experimental MLS build probe**, and record ABI version 1 plus `passed` without crashes or secret/plaintext logs. This validates JNI loading only; it is not an E2EE claim.

| Platform                              | Target coverage                          | Current evidence           |
| ------------------------------------- | ---------------------------------------- | -------------------------- |
| Android 10/11                         | legacy location permission, scoped files | BLOCKED                    |
| Android 12                            | Bluetooth permission/FGS changes         | BLOCKED                    |
| Android 13/14                         | nearby Wi-Fi + FGS types                 | BLOCKED                    |
| Android 15/16/17 preview as available | newest background/local-network changes  | BLOCKED                    |
| Google Pixel                          | reference Android/Play Services          | BLOCKED                    |
| Samsung                               | OEM battery/radio behavior               | BLOCKED                    |
| lower-memory Android Go/midrange      | resource pressure                        | BLOCKED                    |
| iOS current/current-1                 | Swift/interoperability/background        | M8, requires macOS/devices |

At least two Android models and three total devices are needed for M2/M3; Android↔iOS needs one supported device each.
