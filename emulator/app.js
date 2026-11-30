(() => {
  "use strict";
  const config = window.KOS_EMULATOR_CONFIG || {};
  const frame = document.getElementById("runtime-frame");
  const standby = document.getElementById("standby");
  const state = document.getElementById("runtime-state");
  const stateText = state.querySelector("span");
  const standbyCopy = document.getElementById("standby-copy");
  const standbyStatus = document.getElementById("standby-status-text");
  const runtimeName = document.getElementById("runtime-name");
  const connectionValue = document.getElementById("connection-value");
  const launch = document.getElementById("launch-button");
  const retry = document.getElementById("retry-button");
  const liveDot = document.getElementById("live-dot");
  const controlButtons = [...document.querySelectorAll("[data-action]")];
  const configuredUrl = typeof config.runtimeUrl === "string" ? config.runtimeUrl.trim() : "";
  let runtimeOrigin = "";

  function resolveRuntimeUrl(value) {
    try {
      const url = new URL(value, window.location.href);
      return url.protocol === "https:" ? url : null;
    } catch (_) {
      return null;
    }
  }

  const runtimeUrl = resolveRuntimeUrl(configuredUrl);
  const ready = Boolean(runtimeUrl);
  if (runtimeUrl) runtimeOrigin = runtimeUrl.origin;

  runtimeName.textContent = config.runtimeName || "Android runtime";
  launch.disabled = !ready;
  launch.textContent = ready ? "Start Android" : "Runtime not configured";
  standbyCopy.textContent = ready
    ? "The Android host is configured. Start a session to connect this device."
    : "The Android runtime host has not been deployed yet. This workspace is waiting for its engine.";
  standbyStatus.textContent = ready ? "Runtime host configured" : "Waiting for runtime host";
  connectionValue.textContent = ready ? "Ready to connect" : "Offline";
  stateText.textContent = ready ? "Runtime ready" : "Runtime not connected";

  function showStatus(status, message) {
    const connected = status === "connected";
    state.classList.toggle("connected", connected);
    liveDot.classList.toggle("connected", connected);
    stateText.textContent = message;
    connectionValue.textContent = connected ? "Android ready" : (ready ? "Connecting" : "Offline");
    standbyStatus.textContent = message;
  }

  function startRuntime() {
    if (!ready) return;
    frame.src = runtimeUrl.href;
    frame.hidden = false;
    standby.hidden = true;
    showStatus("connecting", "Connecting to Android host…");
    launch.disabled = true;
    launch.textContent = "Connecting…";
  }

  launch.addEventListener("click", startRuntime);
  retry.addEventListener("click", () => {
    if (!ready) {
      standbyStatus.textContent = "No runtime URL configured";
      return;
    }
    if (frame.hidden) startRuntime();
    else {
      showStatus("connecting", "Reconnecting to Android host…");
      frame.src = runtimeUrl.href;
    }
  });

  /* Navigation controls remain disabled until a real, authenticated control
     bridge is implemented. The UI must never imply that an inert button works. */
  controlButtons.forEach(button => { button.disabled = true; });

  document.getElementById("fullscreen-button").addEventListener("click", () => {
    const target = document.getElementById("device-frame");
    if (document.fullscreenElement) document.exitFullscreen?.();
    else target.requestFullscreen?.();
  });

  window.addEventListener("message", event => {
    if (!ready || event.origin !== runtimeOrigin) return;
    if (!event.data || event.data.type !== "kos-emulator-status") return;
    if (event.data.status === "ready") {
      showStatus("connected", "Android runtime connected");
      launch.disabled = false;
      launch.textContent = "Restart Android";
    } else if (event.data.status === "error") {
      showStatus("error", "Runtime reported an error");
      launch.disabled = false;
      launch.textContent = "Try again";
    }
  });
})();