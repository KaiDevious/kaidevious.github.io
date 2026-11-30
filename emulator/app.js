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

  function validRuntimeUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.origin !== window.location.origin;
    } catch (_) {
      return false;
    }
  }

  const ready = validRuntimeUrl(configuredUrl);
  runtimeName.textContent = config.runtimeName || "Android runtime";
  if (ready) {
    launch.disabled = false;
    launch.textContent = "Start Android";
    standbyCopy.textContent = "The Android host is configured. Start a session to connect this device.";
    standbyStatus.textContent = "Runtime host configured";
    connectionValue.textContent = "Ready to connect";
  } else {
    launch.disabled = true;
    launch.textContent = "Runtime not configured";
    standbyCopy.textContent = "The Android runtime host has not been deployed yet. This workspace is waiting for its engine.";
    standbyStatus.textContent = "Waiting for runtime host";
    connectionValue.textContent = "Offline";
  }

  function setConnectedUI(connected) {
    state.classList.toggle("connected", connected);
    liveDot.classList.toggle("connected", connected);
    stateText.textContent = connected ? "Session launched" : (ready ? "Runtime ready" : "Runtime not connected");
    connectionValue.textContent = connected ? "Session started" : (ready ? "Ready to connect" : "Offline");
    standbyStatus.textContent = connected ? "Connecting to Android session" : (ready ? "Runtime host configured" : "Waiting for runtime host");
  }

  function startRuntime() {
    if (!ready) return;
    frame.src = configuredUrl;
    frame.hidden = false;
    standby.hidden = true;
    setConnectedUI(true);
    launch.disabled = true;
    launch.textContent = "Session starting…";
    controlButtons.forEach(button => button.disabled = false);
  }

  function stopRuntime() {
    frame.removeAttribute("src");
    frame.hidden = true;
    standby.hidden = false;
    setConnectedUI(false);
    launch.disabled = !ready;
    launch.textContent = ready ? "Start Android" : "Runtime not configured";
    controlButtons.forEach(button => button.disabled = true);
  }

  launch.addEventListener("click", startRuntime);
  retry.addEventListener("click", () => {
    if (ready && !frame.hidden) {
      frame.src = configuredUrl;
      setConnectedUI(true);
    } else {
      standbyStatus.textContent = ready ? "Ready to launch" : "No runtime URL configured";
    }
  });

  controlButtons.forEach(button => {
    button.addEventListener("click", () => {
      if (frame.hidden || !frame.contentWindow) return;
      const action = button.dataset.action;
      /* Runtime-specific navigation messages are intentionally not sent until
         the host adapter and its allowed message schema are agreed. */
      standbyStatus.textContent = action + " control awaits runtime adapter";
    });
  });

  document.getElementById("fullscreen-button").addEventListener("click", () => {
    const target = document.getElementById("device-frame");
    if (document.fullscreenElement) document.exitFullscreen?.();
    else target.requestFullscreen?.();
  });

  window.addEventListener("message", event => {
    if (!ready || event.origin !== new URL(configuredUrl).origin) return;
    if (!event.data || event.data.type !== "kos-emulator-status") return;
    if (event.data.status === "ready") {
      launch.disabled = false;
      launch.textContent = "Restart Android";
      setConnectedUI(true);
    }
  });

  if (!ready) setConnectedUI(false);
})();