# Development setup

## JavaScript/simulator (reproducible here)

Install Node 24.21.0 (`.nvmrc`) and pnpm 12.4.2, then:

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm check
pnpm tasks:validate
pnpm mobile:start
```

The last command expects a custom development build, not Expo Go.

## Android native

Install JDK 17, Android Studio/SDK, platform-tools, an SDK matching Expo 58 requirements, and enable developer/USB debugging on two Google Play services Android devices. Set `ANDROID_HOME`, confirm `java -version` and `adb devices -l`, then:

```bash
pnpm --filter @mesh/mobile exec expo prebuild --clean
pnpm mobile:android
```

Grant prompted nearby/location/Bluetooth permissions. Do not commit generated native directories. Use the M2 device plan before recording radio evidence.

### GitHub-hosted build

For hosts that cannot compile Android locally, run the manual `Android development build` workflow. It uses Ubuntu 24.04 x64 and JDK 17, runs Expo prebuild, executes `:app:assembleDebug`, and retains the resulting APK artifact for seven days. This proves only that the native project compiles; it does not satisfy emulator or physical-radio acceptance criteria.

```bash
gh workflow run android-build.yml
gh run watch
```

## iOS

Requires macOS, Xcode 14+ (verify current Expo 58 requirement), CocoaPods/SPM, Apple signing, and at least two physical devices for peer tests. The Swift file is a placeholder; `expo run:ios` does not constitute completed support.
