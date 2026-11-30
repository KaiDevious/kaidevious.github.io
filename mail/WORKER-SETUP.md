# kOS-Mail Cloudflare OAuth Worker

This Worker is designed for the Xbox Edge popup-unload problem: Google sign-in happens as a full-page redirect in the same tab, followed by a server-side authorization-code exchange. Gmail refresh tokens stay in Cloudflare KV; the browser receives only an HttpOnly session cookie.

## 1. Create the Worker

1. In Cloudflare, open **Workers & Pages** and create a Worker named `kos-mail-oauth`.
2. Deploy the contents of `worker.js`.
3. Copy its HTTPS URL.

## 2. Create the KV namespace

1. In Cloudflare, open **Workers & Pages → KV**.
2. Create a namespace named `KOS_MAIL_SESSIONS`.
3. In the Worker settings, add a KV binding named exactly `KOS_MAIL_SESSIONS` and select that namespace.

## 3. Configure Worker variables and secrets

Add this plain-text variable:

- `FRONTEND_ORIGIN` = `https://kaidevious.github.io`

Add these encrypted secrets (never commit them):

- `GOOGLE_CLIENT_ID` = the existing Google **Web application** client ID
- `GOOGLE_CLIENT_SECRET` = the client secret from that same Web OAuth client
- `SESSION_SECRET` = a long random value (at least 32 random characters)

## 4. Update Google OAuth settings

In Google Cloud Console → APIs & Services → Credentials → the existing Web OAuth client:

- Keep Authorized JavaScript origin: `https://kaidevious.github.io`
- Add Authorized redirect URI: `https://YOUR-WORKER-URL/auth/callback` (exact Worker URL; no trailing slash after callback)
- Ensure Gmail API is enabled and the OAuth consent screen has your account as a test user if the app is in Testing.

## 5. Set the frontend Worker URL

In `mail/config.js`, replace `https://SET-WORKER-NAME.workers.dev` with the exact deployed Worker origin, e.g. `https://kos-mail-oauth.example.workers.dev`.

## 6. Deploy and test

Deploy the Worker, publish the GitHub Pages branch, then open `https://kaidevious.github.io/mail/`. Connect Gmail should navigate away to Google in the same tab and return to kOS-Mail.

## Security notes

- No Google client secret or refresh token is sent to GitHub Pages.
- Refresh tokens are stored in Cloudflare KV and accessed only by the Worker.
- Session cookies are HttpOnly, Secure, SameSite=None, and Partitioned for cross-origin API calls from GitHub Pages. The browser must support partitioned (CHIPS) cookies.
- OAuth state is checked on callback, and a short-lived one-time ticket is used to establish the browser session after redirect.
- The Worker allows browser API calls only from the configured frontend origin.
- Gmail API calls are proxied by the Worker; the browser never receives OAuth access or refresh tokens.
- KV session records expire after 30 days; users can reconnect after expiry.
- This is a single-user prototype. Before offering accounts to other users, add account isolation, abuse controls, logging hygiene, and a privacy policy.
