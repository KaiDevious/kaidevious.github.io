# kOS Emulator

The browser workspace for the kOS Android emulator, served at `/emulator/`.

## Current implementation

- The kOS page is a browser client for a real Android 15 virtual device.
- `.github/workflows/kos-emulator-session.yml` builds the PhoneOS APK, boots an Android 15 x86_64 AVD on a GitHub-hosted Linux runner, installs the APK, and exposes the screen through noVNC over a temporary Cloudflare Quick Tunnel.
- The session is limited to 30 minutes and the workflow has a 40-minute hard timeout.
- The page accepts the temporary HTTPS viewer URL from the workflow summary. noVNC handles the VNC password prompt and browser input.

## One-time setup

In the repository's **Settings → Secrets and variables → Actions**, add a repository secret named:

`KOS_EMULATOR_VNC_PASSWORD`

Use a unique 6–8 character password (VNC's classic password authentication truncates at eight characters). Do not put the password in workflow inputs, source files, issues, or chat. The workflow never prints it. Anyone who can read the repository Actions secrets can change the secret; do not share the password or session URL.

## Start a session

1. Open the repository's **Actions** tab.
2. Select **kOS Android 15 browser session**.
3. Choose **Run workflow** on the `feat/kos-emulator` branch.
4. Wait for the job summary to say the session is ready.
5. Copy the **Browser URL** from the summary and paste it into the session URL field at `/emulator/`.
6. Enter the VNC password when noVNC prompts.

The session stops after 30 minutes. Starting another session cancels the previous session.

## Security and limitations

- The Cloudflare Quick Tunnel URL is temporary and publicly reachable, but the VNC desktop is protected by the repository secret. Treat the URL as private anyway.
- The VNC password is not embedded in the page, URL, workflow summary, or logs.
- This is a development bridge, not a hardened multi-user hosting service. Use a unique password and stop the workflow if a URL is shared accidentally.
- GitHub-hosted runners are ephemeral. The Android device and its data disappear when the job ends.
- GitHub's runner availability, KVM access, Android SDK download, and free Actions quota are outside this repository's control. The workflow checks for `/dev/kvm` and fails rather than silently running an unusably slow software emulator.
- The viewer currently provides the actual Android display and pointer/keyboard/touch input. The separate Back/Home/Recents buttons remain disabled until a dedicated authenticated control bridge is implemented.

## Files and boundaries

The feature lives in `/emulator/` and one workflow file. It does not replace the existing `/kOS/`, `/Phone/`, or `/mail/` content. Changes remain on the feature branch until reviewed and merged.
