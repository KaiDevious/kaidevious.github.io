(function () {
  "use strict";
  const SCOPES = "https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/gmail.send";
  const API = "https://gmail.googleapis.com/gmail/v1/users/me";
  let tokenClient = null, accessToken = null, messages = [];
  const $ = (id) => document.getElementById(id);
  const toast = (message) => { const el = $("toast"); el.textContent = message; el.classList.add("show"); window.clearTimeout(toast.timer); toast.timer = window.setTimeout(() => el.classList.remove("show"), 5000); };
  const status = (message) => { const el = $("toast"); window.clearTimeout(toast.timer); el.textContent = message; el.classList.add("show"); };
  const clearStatus = () => { window.clearTimeout(toast.timer); $("toast").classList.remove("show"); };
  const b64url = (value) => btoa(unescape(encodeURIComponent(value))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const decodePart = (value) => { try { return decodeURIComponent(escape(atob(value.replace(/-/g, "+").replace(/_/g, "/")))); } catch (_) { return ""; } };
  function headers(list) { const out = {}; (list || []).forEach((h) => { out[h.name.toLowerCase()] = h.value; }); return out; }
  function findText(payload) { if (!payload) return ""; if (payload.mimeType === "text/plain" && payload.body && payload.body.data) return decodePart(payload.body.data); for (const part of (payload.parts || [])) { const found = findText(part); if (found) return found; } if (payload.body && payload.body.data) return decodePart(payload.body.data); return ""; }
  async function api(path, options) {
    const response = await fetch(API + path, Object.assign({}, options || {}, { headers: Object.assign({ Authorization: "Bearer " + accessToken }, (options && options.headers) || {}) }));
    if (response.status === 401) { disconnect(false); throw new Error("Google authorization expired. Connect Gmail again."); }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error && data.error.message ? data.error.message : "Gmail request failed (" + response.status + ").");
    return data;
  }
  function setConnected(email) { $("welcome-panel").classList.add("hidden"); $("mail-layout").classList.remove("hidden"); $("connection-label").textContent = email || "Gmail connected"; $("connection-label").previousElementSibling.classList.add("connected"); $("connect-button").textContent = "Disconnect"; $("connect-button").dataset.connected = "true"; }
  function disconnect(showMessage) {
    const oldToken = accessToken; accessToken = null; messages = [];
    if (oldToken && window.google && google.accounts && google.accounts.oauth2) google.accounts.oauth2.revoke(oldToken, () => {});
    $("welcome-panel").classList.remove("hidden"); $("mail-layout").classList.add("hidden"); $("connection-label").textContent = "Not connected"; $("connection-label").previousElementSibling.classList.remove("connected"); $("connect-button").textContent = "Connect Gmail"; $("connect-button").dataset.connected = "false"; $("message-list").replaceChildren(); $("message-view").replaceChildren();
    if (showMessage) toast("Gmail disconnected.");
  }
  async function connect() {
    const clientId = window.KOS_MAIL_CONFIG && window.KOS_MAIL_CONFIG.googleClientId;
    if (!clientId || clientId.includes("PASTE_")) { toast("Add your Google Web OAuth client ID in mail/config.js first."); return; }
    if (!window.google || !google.accounts || !google.accounts.oauth2) { toast("Google sign-in is still loading. Try again in a moment."); return; }
    tokenClient = google.accounts.oauth2.initTokenClient({ client_id: clientId, scope: SCOPES, callback: async (response) => {
      if (response.error || !response.access_token) { status("Google sign-in failed: " + (response.error_description || response.error || "No access token was returned.")); return; }
      accessToken = response.access_token;
      status("Google connected. Checking Gmail access…");
      try { const profile = await api("/profile"); setConnected(profile.emailAddress); clearStatus(); await loadInbox(); }
      catch (error) { status("Gmail connection failed: " + error.message); }
    }, error_callback: (error) => {
      const reason = error && error.type ? error.type : "unknown popup error";
      status("Google sign-in did not finish (" + reason + "). Try Connect Gmail again.");
    }});
    status("Waiting for Google sign-in…");
    tokenClient.requestAccessToken({ prompt: "consent" });
  }
  async function loadInbox() {
    if (!accessToken) return; $("refresh-button").disabled = true;
    try {
      const result = await api("/messages?labelIds=INBOX&maxResults=30"); messages = result.messages || []; $("inbox-count").textContent = messages.length ? String(messages.length) : "";
      const list = $("message-list"); list.replaceChildren();
      if (!messages.length) { list.textContent = "Your inbox is empty."; return; }
      for (const item of messages) {
        const detail = await api("/messages/" + encodeURIComponent(item.id) + "?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date");
        const h = headers(detail.payload && detail.payload.headers), row = document.createElement("button"); row.className = "message-row";
        const sender = document.createElement("strong"); sender.textContent = h.from || "(unknown sender)";
        const subject = document.createElement("small"); subject.textContent = h.subject || "(no subject)";
        const snippet = document.createElement("p"); snippet.textContent = detail.snippet || "";
        row.append(sender, subject, snippet); row.addEventListener("click", () => openMessage(item.id, row)); list.append(row);
      }
    } catch (error) { toast(error.message); } finally { $("refresh-button").disabled = false; }
  }
  async function openMessage(id, row) {
    document.querySelectorAll(".message-row").forEach((el) => el.classList.remove("selected")); row.classList.add("selected");
    try {
      const data = await api("/messages/" + encodeURIComponent(id) + "?format=full"), h = headers(data.payload && data.payload.headers), view = $("message-view"); view.replaceChildren();
      const wrap = document.createElement("div"); wrap.className = "message-content";
      const subject = document.createElement("h2"); subject.textContent = h.subject || "(no subject)";
      const meta = document.createElement("div"); meta.className = "message-meta"; meta.textContent = "From: " + (h.from || "Unknown") + "\nTo: " + (h.to || "You") + "\n" + (h.date || "");
      const body = document.createElement("div"); body.className = "message-body"; body.textContent = findText(data.payload) || data.snippet || "This message has no readable plain-text body.";
      wrap.append(subject, meta, body); view.append(wrap);
      await api("/messages/" + encodeURIComponent(id) + "/modify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ removeLabelIds: ["UNREAD"] }) });
    } catch (error) { toast(error.message); }
  }
  async function sendMessage(event) {
    event.preventDefault(); if (!accessToken) { toast("Connect Gmail before sending."); return; }
    const to = $("compose-to").value.trim(), subject = $("compose-subject").value.trim(), body = $("compose-body").value;
    if (/[\r\n]/.test(to)) { toast("Invalid recipient address."); return; } $("send-button").disabled = true;
    try {
      const raw = ["To: " + to, "Subject: " + subject, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "", body].join("\r\n");
      await api("/messages/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ raw: b64url(raw) }) });
      $("compose-dialog").close(); $("compose-form").reset(); toast("Message sent."); await loadInbox();
    } catch (error) { toast(error.message); } finally { $("send-button").disabled = false; }
  }
  $("connect-button").addEventListener("click", () => { if ($("connect-button").dataset.connected === "true") disconnect(true); else connect(); });
  $("welcome-connect").addEventListener("click", connect); $("refresh-button").addEventListener("click", loadInbox);
  $("compose-open").addEventListener("click", () => { if (!accessToken) { toast("Connect Gmail before composing."); return; } $("compose-dialog").showModal(); });
  $("compose-form").addEventListener("submit", sendMessage); $("inbox-nav").addEventListener("click", () => { $("page-title").textContent = "Inbox"; loadInbox(); });
  $("connect-button").dataset.connected = "false";
})();