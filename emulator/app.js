(() => {
  "use strict";
  const frame = document.getElementById("runtime-frame");
  const standby = document.getElementById("standby");
  const state = document.getElementById("runtime-state");
  const stateText = state.querySelector("span");
  const standbyCopy = document.getElementById("standby-copy");
  const standbyStatus = document.getElementById("standby-status-text");
  const connectionValue = document.getElementById("connection-value");
  const launch = document.getElementById("launch-button");
  const retry = document.getElementById("retry-button");
  const liveDot = document.getElementById("live-dot");
  const urlInput = document.getElementById("session-url");

  function setStatus(kind, message, detail) {
    const connected = kind === "connected";
    state.classList.toggle("connected", connected);
    liveDot.classList.toggle("connected", connected);
    stateText.textContent = message;
    connectionValue.textContent = detail;
    standbyStatus.textContent = message;
  }

  function validateSessionUrl(value) {
    try {
      const url = new URL(value.trim());
      if (url.protocol !== "https:" || !url.hostname.endsWith(".trycloudflare.com")) return null;
      if (!url.pathname.endsWith("/vnc.html")) return null;
      return url;
    } catch (_) {
      return null;
    }
  }

  function connect() {
    const url = validateSessionUrl(urlInput.value);
    if (!url) {
      setStatus("error", "Invalid session URL", "Check URL");
      standbyCopy.textContent = "Paste the full HTTPS Browser URL from the GitHub Actions run summary. It must end in /vnc.html.";
      standby.hidden = false;
      frame.hidden = true;
      return;
    }
    url.searchParams.set("autoconnect", "true");
    url.searchParams.set("resize", "scale");
    frame.hidden = false;
    standby.hidden = true;
    frame.src = url.href;
    setStatus("connecting", "Opening secure viewer", "Awaiting VNC password");
    launch.disabled = true;
    launch.textContent = "Opening viewer…";
    retry.hidden = false;
  }

  frame.addEventListener("load", () => {
    if (!frame.hidden) {
      setStatus("connecting", "Viewer loaded", "Enter VNC password");
      launch.disabled = false;
      launch.textContent = "Reconnect";
    }
  });

  launch.addEventListener("click", connect);
  retry.addEventListener("click", connect);
  urlInput.addEventListener("keydown", event => {
    if (event.key === "Enter") connect();
  });

  document.getElementById("fullscreen-button").addEventListener("click", () => {
    const target = document.getElementById("device-frame");
    if (document.fullscreenElement) document.exitFullscreen?.();
    else target.requestFullscreen?.();
  });
})();
