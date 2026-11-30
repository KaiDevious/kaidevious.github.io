# kOS-Mail Web

Browser-based companion interface for kOS-Mail, separate from the Android application in the repository root.

## Google OAuth setup
1. Create a Google OAuth 2.0 Client ID with application type Web application.
2. Add https://kaidevious.github.io as an authorized JavaScript origin. Never put a client secret in this repository.
3. Configure the Google consent screen and add your account as a test user if the app is in testing.

OAuth refresh tokens remain server-side in the Cloudflare Worker.

## Features
- Gmail sign-in, inbox listing, and Gmail search
- Plain-text, sanitized HTML, and XML message display
- XML attachment previews
- Inline CID images; remote images can be loaded after explicit consent
- Active third-party embeds, scripts, and forms remain blocked for security
- Reply and forward
- Archive, delete (move to Trash), star/unstar, and mark unread
- Send plain-text email with multiple file attachments (25 MB combined client-side limit)
- Receive and download attachments
- Disconnect and revoke the current session

HTML content is displayed in a sandboxed frame with a restrictive Content Security Policy. Large MIME body parts are retrieved through Gmail's attachment endpoint. Scripts, forms, and third-party iframe embeds are not executed. XML is displayed as escaped text, never executed as markup. Gmail account and API limits still apply.

Published at https://kaidevious.github.io/mail/.
