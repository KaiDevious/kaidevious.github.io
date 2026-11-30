/**
 * kOS-Mail OAuth + Gmail API Worker
 *
 * Required bindings:
 *   KV namespace: KOS_MAIL_SESSIONS
 * Required secrets:
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SESSION_SECRET
 * Required vars:
 *   FRONTEND_ORIGIN=https://kaidevious.github.io
 *
 * Register this Worker URL + "/auth/callback" as an Authorized redirect URI
 * on the Google Web OAuth client.
 */
const SCOPES = [
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/gmail.send"
].join(" ");

function cors(origin, env) {
  const allowed = env.FRONTEND_ORIGIN || "https://kaidevious.github.io";
  if (origin !== allowed) return {};
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin"
  };
}
function cookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  const part = raw.split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  if (!part) return "";
  try { return decodeURIComponent(part.slice(name.length + 1)); } catch (_) { return ""; }
}
function b64(bytes) {
  let binary = "";
  new Uint8Array(bytes).forEach(v => binary += String.fromCharCode(v));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function sign(value, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}
async function verifySession(request, env) {
  const value = cookie(request, "kos_mail_session");
  const dot = value.lastIndexOf(".");
  if (dot < 1) return null;
  const id = value.slice(0, dot), signature = value.slice(dot + 1);
  if (await sign(id, env.SESSION_SECRET) !== signature) return null;
  const stored = await env.KOS_MAIL_SESSIONS.get(id, "json");
  return stored && stored.refresh_token ? { id, ...stored } : null;
}
function response(body, status, headers) {
  return new Response(body, { status, headers: Object.assign({
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer"
  }, headers || {}) });
}
function redirect(url, headers) {
  return new Response(null, { status: 302, headers: Object.assign({ Location: url, "Cache-Control": "no-store" }, headers || {}) });
}
async function exchangeCode(code, redirectUri, env) {
  const body = new URLSearchParams({
    code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
    redirect_uri: redirectUri, grant_type: "authorization_code"
  });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.error || "Google token exchange failed.");
  return data;
}
async function gmailAccessToken(session, env) {
  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
    refresh_token: session.refresh_token, grant_type: "refresh_token"
  });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) throw new Error(data.error_description || "Could not refresh Google authorization.");
  return data.access_token;
}
async function handle(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin") || "";
  const corsHeaders = cors(origin, env);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.SESSION_SECRET || !env.KOS_MAIL_SESSIONS) {
    return response("kOS-Mail Worker is not configured. Add its secrets and KV binding.", 503, corsHeaders);
  }

  if (url.pathname === "/auth/start" && request.method === "GET") {
    const state = b64(crypto.getRandomValues(new Uint8Array(32)));
    const callback = new URL("/auth/callback", url.origin).toString();
    const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    google.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID, redirect_uri: callback, response_type: "code",
      scope: SCOPES, access_type: "offline", prompt: "consent", include_granted_scopes: "true", state
    }).toString();
    return redirect(google.toString(), {
      "Set-Cookie": "kos_mail_state=" + encodeURIComponent(state) + "; HttpOnly; Secure; SameSite=Lax; Path=/auth/callback; Max-Age=600"
    });
  }

  if (url.pathname === "/auth/callback" && request.method === "GET") {
    const state = url.searchParams.get("state") || "";
    const savedState = cookie(request, "kos_mail_state");
    const clearState = "kos_mail_state=; HttpOnly; Secure; SameSite=Lax; Path=/auth/callback; Max-Age=0";
    if (!state || !savedState || state !== savedState) return redirect((env.FRONTEND_ORIGIN || "https://kaidevious.github.io") + "/mail/?oauth_error=state", { "Set-Cookie": clearState });
    if (url.searchParams.get("error")) return redirect((env.FRONTEND_ORIGIN || "https://kaidevious.github.io") + "/mail/?oauth_error=denied", { "Set-Cookie": clearState });
    try {
      const callback = new URL("/auth/callback", url.origin).toString();
      const tokens = await exchangeCode(url.searchParams.get("code") || "", callback, env);
      if (!tokens.refresh_token) throw new Error("Google did not issue a refresh token. Remove kOS-Mail access from your Google Account and try again.");
      const id = crypto.randomUUID();
      await env.KOS_MAIL_SESSIONS.put(id, JSON.stringify({ refresh_token: tokens.refresh_token }), { expirationTtl: 60 * 60 * 24 * 30 });
      const ticket = crypto.randomUUID();
      await env.KOS_MAIL_SESSIONS.put("ticket:" + ticket, id, { expirationTtl: 120 });
      return redirect((env.FRONTEND_ORIGIN || "https://kaidevious.github.io") + "/mail/?ticket=" + encodeURIComponent(ticket), {
        "Set-Cookie": clearState
      });
    } catch (error) {
      const target = (env.FRONTEND_ORIGIN || "https://kaidevious.github.io") + "/mail/?oauth_error=" + encodeURIComponent(error.message);
      return redirect(target, { "Set-Cookie": clearState });
    }
  }

  if (url.pathname === "/auth/complete" && request.method === "POST") {
    if (origin !== (env.FRONTEND_ORIGIN || "https://kaidevious.github.io")) return response("Origin check failed.", 403, corsHeaders);
    let payload;
    try { payload = await request.json(); } catch (_) { return response("Invalid session ticket.", 400, corsHeaders); }
    const ticket = String(payload.ticket || "");
    if (!/^[0-9a-f-]{36}$/i.test(ticket)) return response("Invalid session ticket.", 400, corsHeaders);
    const id = await env.KOS_MAIL_SESSIONS.get("ticket:" + ticket);
    if (!id) return response("Sign-in ticket expired. Please connect again.", 401, corsHeaders);
    await env.KOS_MAIL_SESSIONS.delete("ticket:" + ticket);
    const signature = await sign(id, env.SESSION_SECRET);
    const sessionCookie = "kos_mail_session=" + encodeURIComponent(id + "." + signature) + "; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=2592000";
    const headers = new Headers(corsHeaders);
    headers.set("Content-Type", "application/json");
    headers.set("Cache-Control", "no-store");
    headers.append("Set-Cookie", sessionCookie);
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }

  if (url.pathname === "/auth/logout" && request.method === "POST") {
    if (origin !== (env.FRONTEND_ORIGIN || "https://kaidevious.github.io")) return response("Origin check failed.", 403, corsHeaders);
    const session = await verifySession(request, env);
    if (session) {
      await fetch("https://oauth2.googleapis.com/revoke?token=" + encodeURIComponent(session.refresh_token), { method: "POST" });
      await env.KOS_MAIL_SESSIONS.delete(session.id);
    }
    return new Response("Signed out.", { status: 200, headers: Object.assign(corsHeaders, {
      "Content-Type": "text/plain", "Cache-Control": "no-store",
      "Set-Cookie": "kos_mail_session=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0"
    }) });
  }

  if (url.pathname.startsWith("/api/")) {
    if (!corsHeaders["Access-Control-Allow-Origin"] || !["GET", "POST"].includes(request.method)) return response("Not allowed.", 403, corsHeaders);
    if (request.method === "POST" && origin !== (env.FRONTEND_ORIGIN || "https://kaidevious.github.io")) return response("Origin check failed.", 403, corsHeaders);
    const session = await verifySession(request, env);
    if (!session) return response("Not connected. Connect Gmail again.", 401, corsHeaders);
    try {
      const accessToken = await gmailAccessToken(session, env);
      const gmailPath = url.pathname.slice("/api".length) + url.search;
      const upstream = await fetch("https://gmail.googleapis.com/gmail/v1/users/me" + gmailPath, {
        method: request.method,
        headers: {
          "Authorization": "Bearer " + accessToken,
          ...(request.method === "POST" ? { "Content-Type": request.headers.get("Content-Type") || "application/json" } : {})
        },
        body: request.method === "POST" ? await request.arrayBuffer() : undefined
      });
      const headers = new Headers(corsHeaders);
      headers.set("Cache-Control", "no-store");
      headers.set("Content-Type", upstream.headers.get("Content-Type") || "application/json");
      return new Response(await upstream.arrayBuffer(), { status: upstream.status, headers });
    } catch (error) {
      return response(error.message || "Gmail request failed.", 502, corsHeaders);
    }
  }
  return response("kOS-Mail OAuth service is running.", 200, corsHeaders);
}
export default { fetch: handle };
