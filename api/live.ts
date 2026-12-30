import { allow, handle, json, ss } from "./_ss.js";
// One short-lived pass for one live signing session. The real key never leaves the server.
export const POST = handle(async req => {
  allow(req, "live", 25);
  const s = await ss("/realtime/client_secrets", {
    expires_after_seconds: 60,
    session: { modalities: ["slr"], slr: { model: "iris.5.view", fps: 30, interim: { model: "iris.5.glimpse", rate_hz: 3 }, sign_activity_detection: { enabled: true, autotrigger: false } } },
  }, "sign-activity-detection");
  return json({ secret: s.client_secret.value, iceServers: s.ice_servers });
});
