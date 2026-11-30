(function () {
  "use strict";
  const API = (window.KOS_MAIL_CONFIG && window.KOS_MAIL_CONFIG.workerBaseUrl || "").replace(/\/$/, "") + "/api";
  let connected = false, messages = [];
  const $ = (id) => document.getElementById(id);
  const toast = (message) => { const el = $("toast"); el.textContent = message; el.classList.add("show"); window.clearTimeout(toast.timer); toast.timer = window.setTimeout(() => el.classList.remove("show"), 6000); };
  const status = (message) => { const el = $("toast"); window.clearTimeout(toast.timer); el.textContent = message; el.classList.add("show"); };
  const clearStatus = () => { window.clearTimeout(toast.timer); $("toast").classList.remove("show"); };
  const b64url = (value) => btoa(unescape(encodeURIComponent(value))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const decodePart = (value) => { try { return decodeURIComponent(escape(atob(value.replace(/-/g, "+").replace(/_/g, "/")))); } catch (_) { return ""; } };
  function headers(list) { const out = {}; (list || []).forEach((h) => { out[h.name.toLowerCase()] = h.value; }); return out; }
  function findText(payload) { if (!payload) return ""; if (payload.mimeType === "text/plain" && payload.body && payload.body.data) return decodePart(payload.body.data); for (const part of (payload.parts || [])) { const found = findText(part); if (found) return found; } if (payload.body && payload.body.data) return decodePart(payload.body.data); return ""; }
  async function api(path, options) {
    if (!API || API.startsWith("/api")) throw new Error("Set workerBaseUrl in mail/config.js before connecting Gmail.");
    const response = await fetch(API + path, Object.assign({ credentials: "include" }, options || {}));
    const data = await response.clone().json().catch(async () => ({ error: { message: await response.text().catch(() => "") } }));
    if (response.status === 401) { disconnect(false); throw new Error("Gmail session expired. Connect Gmail again."); }
    if (!response.ok) throw new Error(data.error && data.error.message ? data.error.message : (typeof data === "string" ? data : "Gmail request failed (" + response.status + ")."));
    return data;
  }
  function setConnected(email) { connected = true; $("welcome-panel").classList.add("hidden"); $("mail-layout").classList.remove("hidden"); $("connection-label").textContent = email || "Gmail connected"; $("connection-label").previousElementSibling.classList.add("connected"); $("connect-button").textContent = "Disconnect"; $("connect-button").dataset.connected = "true"; }
  function disconnectLocal() {
    connected = false; messages = [];
    $("welcome-panel").classList.remove("hidden"); $("mail-layout").classList.add("hidden"); $("connection-label").textContent = "Not connected"; $("connection-label").previousElementSibling.classList.remove("connected"); $("connect-button").textContent = "Connect Gmail"; $("connect-button").dataset.connected = "false"; $("message-list").replaceChildren(); $("message-view").replaceChildren();
  }
  async function disconnect(showMessage) {
    try { await fetch(API.replace(/\/api$/, "") + "/auth/logout", { method: "POST", credentials: "include" }); } catch (_) {}
    disconnectLocal(); if (showMessage) toast("Gmail disconnected.");
  }
  function connect() {
    const base = window.KOS_MAIL_CONFIG && window.KOS_MAIL_CONFIG.workerBaseUrl;
    if (!base || base.includes("SET-WORKER")) { toast("The kOS-Mail Cloudflare Worker URL has not been configured yet."); return; }
    status("Opening secure Google sign-in…");
    window.location.assign(base.replace(/\/$/, "") + "/auth/start");
  }
  async function loadInbox() {
    if (!connected) return; $("refresh-button").disabled = true;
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
    event.preventDefault(); if (!connected) { toast("Connect Gmail before sending."); return; }
    const to = $("compose-to").value.trim(), subject = $("compose-subject").value.trim(), body = $("compose-body").value;
    if (/[\r\n]/.test(to)) { toast("Invalid recipient address."); return; } $("send-button").disabled = true;
    try {
      const raw = ["To: " + to, "Subject: " + subject, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "", body].join("\r\n");
      await api("/messages/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ raw: b64url(raw) }) });
      $("compose-dialog").close(); $("compose-form").reset(); toast("Message sent."); await loadInbox();
    } catch (error) { toast(error.message); } finally { $("send-button").disabled = false; }
  }
  async function restoreSession() {
    const params = new URLSearchParams(window.location.search);
    if (params.has("oauth_error")) {
      const reason = params.get("oauth_error");
      toast(reason === "state" ? "Sign-in state check failed. Please try again." : reason === "denied" ? "Google sign-in was cancelled." : "Google sign-in failed: " + reason);
      history.replaceState({}, document.title, window.location.pathname);
      return;
    }
    if (!window.KOS_MAIL_CONFIG || !window.KOS_MAIL_CONFIG.workerBaseUrl || window.KOS_MAIL_CONFIG.workerBaseUrl.includes("SET-WORKER")) return;
    if (params.has("ticket")) {
      status("Finishing secure sign-in…");
      try {
        const completed = await fetch(window.KOS_MAIL_CONFIG.workerBaseUrl.replace(/\/$/, "") + "/auth/complete", {
          method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ticket: params.get("ticket") })
        });
        if (!completed.ok) throw new Error(await completed.text());
        history.replaceState({}, document.title, window.location.pathname);
      } catch (error) {
        toast("Could not finish Google sign-in: " + error.message);
        return;
      }
    }
    try {
      const profile = await api("/profile"); setConnected(profile.emailAddress); clearStatus(); await loadInbox();
    } catch (_) { disconnectLocal(); }
  }
  $("connect-button").addEventListener("click", () => { if ($("connect-button").dataset.connected === "true") disconnect(true); else connect(); });
  $("welcome-connect").addEventListener("click", connect); $("refresh-button").addEventListener("click", loadInbox);
  $("compose-open").addEventListener("click", () => { if (!connected) { toast("Connect Gmail before composing."); return; } $("compose-dialog").showModal(); });
  $("compose-form").addEventListener("submit", sendMessage); $("inbox-nav").addEventListener("click", () => { $("page-title").textContent = "Inbox"; loadInbox(); });
  $("connect-button").dataset.connected = "false";
  restoreSession();
})();
