/* Set runtimeUrl only after deploying an authenticated Android emulator host.
   The URL must allow embedding from the kOS site and support browser input. */
window.KOS_EMULATOR_CONFIG = Object.freeze({
  runtimeUrl: "",
  runtimeName: "kOS Android Runtime",
  expectedAndroidVersion: "15"
});