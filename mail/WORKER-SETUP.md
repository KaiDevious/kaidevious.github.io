# kOS-Mail Cloudflare OAuth Worker

The Worker fixes the Xbox Edge popup-unload problem by using a full-page Google OAuth redirect in the same tab. Google refresh tokens remain server-side in Cloudflare KV; GitHub Pages receives only an HttpOnly session cookie.

## Automated deployment (recommended)

The GitHub Actions workflow is `.github/workflows/deploy-kos-mail-worker.yml`. It deploys a Worker named `kos-mail-oauth` and creates or reuses a KV namespace named `KOS_MAIL_SESSIONS`.

In the repository, open **Settings → Secrets and variables → Actions → New repository secret** and add:

| Secret | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token with **Account → Workers Scripts: Edit** and **Account → Workers KV Storage: Edit**, scoped to this account |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID |
| `KOS_MAIL_GOOGLE_CLIENT_ID` | Client ID of the existing Google Web application OAuth client |
| `KOS_MAIL_GOOGLE_CLIENT_SECRET` | Client secret for that same OAuth client |
| `KOS_MAIL_SESSION_SECRET` | Optional; if omitted, the workflow generates a random secret during deployment |

Never commit these values or paste them into chat. The workflow sets `FRONTEND_ORIGIN=https://kaidevious.github.io` itself.

After the workflow is available on the default branch, open **Actions → Deploy kOS-Mail OAuth Worker → Run workflow**. Select the branch containing this setup and run it. The job log reports the deployed Worker URL. Do not share secret values from logs.

## Manual deployment fallback

If you prefer not to use GitHub Actions:

1. In Cloudflare **Workers & Pages**, create a Worker named `kos-mail-oauth` and deploy `mail/worker.js`.
2. Create a KV namespace named `KOS_MAIL_SESSIONS` and bind it to the Worker using that exact binding name.
3. Add the plain-text variable `FRONTEND_ORIGIN=https://kaidevious.github.io`.
4. Add encrypted Worker secrets named `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `SESSION_SECRET`. Use a long random session secret (at least 32 random characters).

## Google OAuth settings

In Google Cloud Console → APIs & Services → Credentials → the existing Web OAuth client:

- Keep the Authorized JavaScript origin: `https://kaidevious.github.io`.
- Add the exact Authorized redirect URI: `https://YOUR-WORKER-URL/auth/callback`.
- Ensure the Gmail API is enabled.
- If the OAuth consent screen is in Testing, add the Google account being used as a test user.

## Frontend Worker URL

After deployment, set `workerBaseUrl` in `mail/config.js` to the exact Worker origin, for example `https://kos-mail-oauth.example.workers.dev`. This URL is public, not a secret. Commit and deploy that frontend change after the Worker URL is known.

## Security and compatibility

- Google client secrets and refresh tokens stay server-side; never put them in source files.
- The Worker stores refresh tokens in KV and proxies Gmail API requests. Browser JavaScript never receives Google access or refresh tokens.
- OAuth state is validated on callback, and a short-lived one-time ticket establishes the browser session.
- The browser receives an HttpOnly, Secure, SameSite=None, Partitioned session cookie. Xbox Edge must support partitioned (CHIPS) cookies for cross-site API calls; this must be tested on the console.
- Session records expire after 30 days; reconnect after expiry.
- This is a prototype, not a hardened multi-user mail service. Before offering accounts to other users, add account isolation, abuse controls, monitoring/logging hygiene, and a privacy policy.
