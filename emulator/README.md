# kOS Emulator

The browser workspace for the kOS Android emulator, served at `/emulator/`.

## Current state

This commit adds the kOS-owned browser shell only. It does **not** contain or boot an Android virtual machine yet. The UI intentionally reports the runtime as disconnected until a real host is configured; it does not display a fake Android screen.

## Planned architecture

- **Frontend:** this directory, hosted with the kOS GitHub Pages site.
- **Runtime:** a separately hosted Linux machine with hardware virtualization (KVM), an Android 15 system image, and a browser-streaming/control service.
- **Bridge:** an authenticated, same-origin reverse proxy or explicitly allowlisted HTTPS runtime endpoint. The runtime must permit embedding and WebSocket traffic from the kOS site.
- **PhoneOS:** install the existing kOS PhoneOS APK into the Android 15 virtual device after the runtime is provisioned.

GitHub Pages is static hosting and cannot run QEMU/KVM or keep an Android VM alive. A real runtime host is therefore required. The Xbox browser is only the client; the heavy Android work must happen on the host.

## Engine evaluation

A candidate for the runtime layer is [android-emulator-platform](https://github.com/adit9852/android-emulator-platform), an MIT-licensed, self-hosted browser streaming platform using Android emulators, Docker, scrcpy and noVNC. It requires a Linux host with virtualization support. It has not yet been deployed or connected to this page.

The fully browser-native AOSP 15 project [Vetro](https://github.com/1vcian/Vetro) was evaluated but not selected: its own README describes it as source-available under the PolyForm Noncommercial License, not open source, and its stated target is desktop Chrome/Edge with 8 GB RAM. It is not a safe assumption for the Xbox browser.

## Runtime configuration

After a runtime host is deployed and its embedding/security model is verified, set `runtimeUrl` in `runtime.config.js` to its HTTPS browser endpoint. Do not put API tokens, passwords, or long-lived secrets in this file. The endpoint must be protected by its own authentication and must allow only the kOS origin.

## Planned milestones

1. Browser shell and runtime boundary (this commit).
2. Provision a Linux/KVM runtime and pin an Android 15 image.
3. Add an authenticated session API and browser stream.
4. Install the current kOS PhoneOS APK automatically at device creation.
5. Add verified Back, Home, Recents, rotation, power, and APK install controls.
6. Test the complete flow in Xbox Microsoft Edge before enabling the launch button.
