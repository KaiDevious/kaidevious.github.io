# kOS-Mail Web

This is a browser-based companion interface for kOS-Mail. It is separate from the Android application in the repository root.

## Google OAuth setup

1. In Google Cloud Console, create an OAuth 2.0 Client ID with application type **Web application**. The Android client ID is not valid for this browser app.
2. Add the published site origin to **Authorized JavaScript origins**: `https://kaidevious.github.io`. Do not add a client secret to this repository.
3. Put the Web client ID in `config.js` as `googleClientId`.
4. Ensure the Google OAuth consent screen is configured and your account is an allowed test user if the app is in testing.

The app requests Gmail modify and send permissions. Access tokens stay in memory in the current browser tab; they are not written to local storage or sent to kOS Cloud. Disconnect revokes the current token when Google accepts the request.

## Supported in this first web version

- Google sign-in using Google Identity Services
- Inbox listing and message reading (plain-text body)
- Mark a message as read
- Send a plain-text email
- Disconnect / revoke the current browser token

HTML email rendering, attachments, multiple providers, offline caching, and persistent account sessions are not implemented yet.

## GitHub Pages path

This folder is published at `https://kaidevious.github.io/mail/` from the user-site repository.
