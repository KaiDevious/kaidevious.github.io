(function () {
  "use strict";
  const API = (window.KOS_MAIL_CONFIG && window.KOS_MAIL_CONFIG.workerBaseUrl || "").replace(/\/$/, "") + "/api";
  const MAX_ATTACHMENTS = 25 * 1024 * 1024;
  let connected = false, messages = [];
  const $ = (id) => document.getElementById(id);
  const toast = (message) => { const el = $("toast"); el.textContent = message; el.classList.add("show"); window.clearTimeout(toast.timer); toast.timer = window.setTimeout(() => el.classList.remove("show"), 6000); };
  const status = (message) => { const el = $("toast"); window.clearTimeout(toast.timer); el.textContent = message; el.classList.add("show"); };
  const clearStatus = () => { window.clearTimeout(toast.timer); $("toast").classList.remove("show"); };
  const b64url = (value) => btoa(unescape(encodeURIComponent(value))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  function bytesToBase64(bytes) { let binary = ""; const step = 0x8000; for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode(...bytes.subarray(i, i + step)); return btoa(binary); }
  function base64ToBytes(value) { const normalized = value.replace(/-/g, "+").replace(/_/g, "/"); const binary = atob(normalized); const bytes = new Uint8Array(binary.length); for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i); return bytes; }
  const decodePart = (value) => { try { return new TextDecoder().decode(base64ToBytes(value)); } catch (_) { return ""; } };
  function headers(list) { const out = {}; (list || []).forEach((h) => { out[h.name.toLowerCase()] = h.value; }); return out; }
  function collectAttachments(payload, output) {
    if (!payload) return;
    const filename = payload.filename || "";
    const disposition = (headers(payload.headers)["content-disposition"] || "").toLowerCase();
    if (filename || disposition.includes("attachment")) {
      output.push({ filename: filename || "attachment", mimeType: payload.mimeType || "application/octet-stream", size: Number(payload.body && payload.body.size || 0), attachmentId: payload.body && payload.body.attachmentId, data: payload.body && payload.body.data });
    }
    (payload.parts || []).forEach((part) => collectAttachments(part, output));
  }
  function findText(payload) {
    if (!payload) return "";
    if (payload.mimeType === "text/plain" && payload.body && payload.body.data) return decodePart(payload.body.data);
    for (const part of (payload.parts || [])) { const found = findText(part); if (found) return found; }
    return "";
  }
  function formatSize(bytes) { if (!bytes) return "Size unavailable"; const units = ["B", "KB", "MB", "GB"]; let value = bytes, unit = 0; while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; } return value.toFixed(unit ? 1 : 0) + " " + units[unit]; }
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
    status("Opening secure Google sign-in…"); window.location.assign(base.replace(/\/$/, "") + "/auth/start");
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
  async function downloadAttachment(messageId, attachment) {
    try {
      let encoded = attachment.data;
      if (!encoded && attachment.attachmentId) {
        const result = await api("/messages/" + encodeURIComponent(messageId) + "/attachments/" + encodeURIComponent(attachment.attachmentId));
        encoded = result.data;
      }
      if (!encoded) throw new Error("This attachment has no downloadable content.");
      const blob = new Blob([base64ToBytes(encoded)], { type: attachment.mimeType || "application/octet-stream" });
      const url = URL.createObjectURL(blob), link = document.createElement("a");
      link.href = url; link.download = attachment.filename; document.body.append(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) { toast("Download failed: " + error.message); }
  }
  async function openMessage(id, row) {
    document.querySelectorAll(".message-row").forEach((el) => el.classList.remove("selected")); row.classList.add("selected");
    try {
      const data = await api("/messages/" + encodeURIComponent(id) + "?format=full"), h = headers(data.payload && data.payload.headers), view = $("message-view"); view.replaceChildren();
      const wrap = document.createElement("div"); wrap.className = "message-content";
      const subject = document.createElement("h2"); subject.textContent = h.subject || "(no subject)";
      const meta = document.createElement("div"); meta.className = "message-meta"; meta.textContent = "From: " + (h.from || "Unknown") + "\nTo: " + (h.to || "You") + "\n" + (h.date || "");
      const body = document.createElement("div"); body.className = "message-body"; body.textContent = findText(data.payload) || data.snippet || "This message has no readable plain-text body.";
      wrap.append(subject, meta, body);
      const attachments = []; collectAttachments(data.payload, attachments);
      if (attachments.length) {
        const section = document.createElement("section"); section.className = "attachments-section";
        const heading = document.createElement("h3"); heading.textContent = "Attachments (" + attachments.length + ")"; section.append(heading);
        attachments.forEach((attachment) => {
          const button = document.createElement("button"); button.type = "button"; button.className = "attachment-download";
          const name = document.createElement("strong"); name.textContent = attachment.filename;
          const size = document.createElement("small"); size.textContent = formatSize(attachment.size) + " · " + attachment.mimeType + " · Download";
          button.append(name, size); button.addEventListener("click", () => downloadAttachment(id, attachment)); section.append(button);
        });
        wrap.append(section);
      }
      view.append(wrap);
      await api("/messages/" + encodeURIComponent(id) + "/modify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ removeLabelIds: ["UNREAD"] }) });
    } catch (error) { toast(error.message); }
  }
  function encodeFilename(name) { return "UTF-8''" + encodeURIComponent(name).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()); }
  function wrapBase64(value) { return value.match(/.{1,76}/g)?.join("\r\n") || ""; }
  async function sendMessage(event) {
    event.preventDefault(); if (!connected) { toast("Connect Gmail before sending."); return; }
    const to = $("compose-to").value.trim(), subject = $("compose-subject").value.trim(), body = $("compose-body").value, files = Array.from($("compose-files").files || []);
    if (/[\r\n]/.test(to)) { toast("Invalid recipient address."); return; }
    const totalSize = files.reduce((sum, file) => sum + file.size, 0);
    if (totalSize > MAX_ATTACHMENTS) { toast("Attachments exceed 25 MB total. Remove some files and try again."); return; }
    $("send-button").disabled = true;
    try {
      const boundary = "kosmail_" + crypto.randomUUID().replace(/-/g, ""), safeSubject = subject.replace(/[\r\n]/g, " ");
      const parts = ["To: " + to, "Subject: " + safeSubject, "MIME-Version: 1.0"];
      if (!files.length) parts.push("Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: 8bit", "", body);
      else {
        parts.push('Content-Type: multipart/mixed; boundary="' + boundary + '"', "", "--" + boundary, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: 8bit", "", body);
        for (const file of files) {
          const encoded = wrapBase64(bytesToBase64(new Uint8Array(await file.arrayBuffer())));
          const fallbackName = file.name.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_");
          parts.push("--" + boundary, "Content-Type: " + (file.type || "application/octet-stream") + '; name="' + fallbackName + '"', "Content-Transfer-Encoding: base64", 'Content-Disposition: attachment; filename="' + fallbackName + '"; filename*=' + encodeFilename(file.name), "", encoded);
        }
        parts.push("--" + boundary + "--");
      }
      const raw = b64url(parts.join("\r\n"));
      await api("/messages/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ raw }) });
      $("compose-dialog").close(); $("compose-form").reset(); $("compose-file-list").replaceChildren(); toast("Message sent."); await loadInbox();
    } catch (error) { toast(error.message); } finally { $("send-button").disabled = false; }
  }
  function renderSelectedFiles() {
    const list = $("compose-file-list"); list.replaceChildren();
    Array.from($("compose-files").files || []).forEach((file) => {
      const item = document.createElement("div"); item.className = "selected-file";
      const name = document.createElement("span"); name.textContent = file.name + " · " + formatSize(file.size);
      item.append(name); list.append(item);
    });
  }
  async function restoreSession() {
    const params = new URLSearchParams(window.location.search);
    if (params.has("oauth_error")) {
      const reason = params.get("oauth_error");
      toast(reason === "state" ? "Sign-in state check failed. Please try again." : reason === "denied" ? "Google sign-in was cancelled." : "Google sign-in failed: " + reason);
      history.replaceState({}, document.title, window.location.pathname); return;
    }
    if (!window.KOS_MAIL_CONFIG || !window.KOS_MAIL_CONFIG.workerBaseUrl || window.KOS_MAIL_CONFIG.workerBaseUrl.includes("SET-WORKER")) return;
    if (params.has("ticket")) {
      status("Finishing secure sign-in…");
      try {
        const completed = await fetch(window.KOS_MAIL_CONFIG.workerBaseUrl.replace(/\/$/, "") + "/auth/complete", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticket: params.get("ticket") }) });
        if (!completed.ok) throw new Error(await completed.text());
        history.replaceState({}, document.title, window.location.pathname);
      } catch (error) { toast("Could not finish Google sign-in: " + error.message); return; }
    }
    try { const profile = await api("/profile"); setConnected(profile.emailAddress); clearStatus(); await loadInbox(); }
    catch (_) { disconnectLocal(); }
  }
  $("connect-button").addEventListener("click", () => { if ($("connect-button").dataset.connected === "true") disconnect(true); else connect(); });
  $("welcome-connect").addEventListener("click", connect); $("refresh-button").addEventListener("click", loadInbox);
  $("compose-open").addEventListener("click", () => { if (!connected) { toast("Connect Gmail before composing."); return; } $("compose-dialog").showModal(); });
  $("compose-form").addEventListener("submit", sendMessage); $("compose-files").addEventListener("change", renderSelectedFiles);
  $("inbox-nav").addEventListener("click", () => { $("page-title").textContent = "Inbox"; loadInbox(); });
  $("connect-button").dataset.connected = "false"; restoreSession();
})();