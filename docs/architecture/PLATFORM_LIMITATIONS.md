# Platform limitations

## Android

Nearby requires version-dependent location/Bluetooth/nearby-Wi-Fi permissions and Google Play services. Permission denial prevents discovery/advertising. Android 12+ restricts foreground-service starts from background; Android 14+ requires declared service type/permission prerequisites. Initial product operation is foreground-only until connected-device foreground service behavior, OEM battery policies, screen lock, and airplane-mode radio combinations pass device tests.

## iOS

Linux cannot build/sign/test iOS. Normal background apps are suspended; generic continuous peer discovery is not an entitlement. Google Nearby Swift integration needs Xcode 14+ per current docs, Wi-Fi capabilities as applicable, Bonjour/local-network descriptions, and physical devices. Foreground-only functionality is the safe initial assumption.

## Shared

Radio range, concurrency, throughput, reconnection, and battery vary by hardware/OS. No emulator or simulator establishes these limits. Airplane use is subject to airline/crew rules. The product is not an emergency system.
