# kOS PhoneOS Android wrapper

This Android app launches the existing PhoneOS website inside a native Android WebView. It is the installable app that runs on the Android 15 cloud emulator; it does not replace the PhoneOS website.

## Build

GitHub Actions builds a debug APK with Android SDK 35 and Java 17. The APK is published as a workflow artifact. If the repository has an `APPETIZE_API_TOKEN` Actions secret, the workflow also uploads the APK to Appetize and updates `Phone/emulator.json` with the returned build ID.

## Emulator target

- Device: Pixel 9 Pro
- Android: 15.0
- App ID: `io.github.kaidevious.phoneos`
- Website: `https://kaidevious.github.io/Phone/`

The app enables JavaScript, DOM storage and the Android document picker while restricting mixed-content and local-file access. Some browser-only capabilities (including Google OAuth inside embedded WebViews and Bluetooth) may be limited by Android WebView or the cloud emulator.
