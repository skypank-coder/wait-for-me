export type AskState = "connecting" | "ready" | "signing" | "reading";
export interface Asking { finish(): void; cancel(): void; result: Promise<string> }
const API = "https://api.sign-speak.com";

/** One signed question, read live by IRIS 5. Video goes straight from this browser to Sign-Speak, only while asking. */
export function ask(track: MediaStreamTrack, on: { state(s: AskState): void; text(t: string): void }, auto = true): Asking {
  let finish = () => {}, cancel = () => {};
  const result = new Promise<string>((resolve, reject) => {
    let pc: RTCPeerConnection | null = null, callUrl = "", secret = "", over = false, began = false, idle = 0;
    const timers: number[] = [];
    const end = (err?: Error, text = "") => {
      if (over) return; over = true; timers.forEach(clearTimeout); clearTimeout(idle);
      if (callUrl) fetch(callUrl, { method: "DELETE", headers: { Authorization: `Bearer ${secret}` }, keepalive: true }).catch(() => {});
      pc?.close(); err ? reject(err) : resolve(text);
    };
    cancel = () => end(new DOMException("Cancelled", "AbortError"));
    const limit = (ms: number, msg: string) => { timers.push(window.setTimeout(() => end(new Error(msg)), ms)); };
    (async () => { await null; if (over) return;
      on.state("connecting"); limit(30_000, "Could not reach the signing service. Check your connection and try again.");
      const r = await fetch("/api/live", { method: "POST" }), s = await r.json(); if (over) return;
      if (!r.ok) throw new Error(s.error); secret = s.secret;
      pc = new RTCPeerConnection({ iceServers: s.iceServers });
      const ch = pc.createDataChannel("sign-speak-events"), send = (type: string) => ch.readyState === "open" && ch.send(JSON.stringify({ type, event_id: crypto.randomUUID() }));
      let sent = false;
      finish = () => { if (began && !sent) { sent = true; on.state("reading"); send("slr.stop"); limit(15_000, "That took too long to read. Please sign it again."); } };
      ch.onmessage = e => {
        const m = JSON.parse(e.data); if (import.meta.env.DEV) console.debug("live", Math.round(performance.now()), m.type, m.state ?? m.text ?? m.queue_position ?? m.error?.message ?? "");
        if (m.type === "session.admitted") { on.text(""); timers.splice(0).forEach(clearTimeout); setTimeout(() => send("slr.start"), 900); limit(45_000, "No question came through. Please try again."); }
        if (m.type === "slr.started") { began = true; on.state("ready"); }
        if (m.type === "sign_activity_detection.activity") { clearTimeout(idle); if (m.state === "signing") on.state("signing"); else if (auto && began) idle = window.setTimeout(finish, 900); }
        if (m.type === "session.waiting" && m.queue_position > 0) on.text(`Someone else is asking. You are number ${m.queue_position} in line.`);
        if (m.type === "slr.transcript.done") end(undefined, m.text ?? "");
        if ((m.type === "error" && (m.fatal ?? m.error?.fatal)) || m.type === "session.ended") end(new Error("The signing service stopped. Please try again."));
      };
      pc.onconnectionstatechange = () => { if (pc?.connectionState === "failed") end(new Error("Your network blocked the video link. Try another network, or type your question.")); };
      const pending: (RTCIceCandidate | null)[] = [];
      const trickle = () => {
        if (!pending.length || !pc) return; const by = new Map<string, string[]>(); let last = false;
        for (const c of pending.splice(0)) { if (!c?.candidate) { last = true; continue; } const k = c.sdpMid ?? "0"; by.set(k, [...(by.get(k) ?? []), `a=${c.candidate}`]); }
        const lines = [...by].flatMap(([mid, cs]) => [`m=${pc!.getTransceivers().find(t => t.mid === mid)?.receiver.track.kind ?? "audio"} 9 UDP/TLS/RTP/SAVPF 0`, `a=mid:${mid}`, ...cs]);
        if (last) lines.push("a=end-of-candidates");
        fetch(callUrl, { method: "PATCH", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/trickle-ice-sdpfrag" }, body: lines.join("\r\n") + "\r\n" }).catch(() => {});
      };
      pc.onicecandidate = ({ candidate }) => { pending.push(candidate); if (callUrl) trickle(); };
      pc.addTransceiver("audio");
      // Hands blur first when a call starts at low quality, so ask for a sharp picture from the first frame.
      track.contentHint = "detail";
      const tx = pc.addTransceiver(track, { direction: "sendrecv", streams: [new MediaStream([track])], sendEncodings: [{ maxBitrate: 3_000_000, maxFramerate: 30 }] });
      const p = tx.sender.getParameters(); p.degradationPreference = "maintain-resolution"; tx.sender.setParameters(p).catch(() => {});
      await pc.setLocalDescription(await pc.createOffer());
      const res = await fetch(`${API}/v1/realtime/calls`, { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/sdp" }, body: pc.localDescription!.sdp });
      if (res.status !== 201) throw new Error("The signing service is busy. Try again in a moment.");
      callUrl = new URL(res.headers.get("Location")!, API).href; const sdp = await res.text(); if (over) return;
      await pc.setRemoteDescription({ type: "answer", sdp }); trickle();
    })().catch(e => end(e instanceof TypeError ? new Error("We can't reach the signing service. Check your connection, or type your question.") : e));
  });
  return { finish: () => finish(), cancel: () => cancel(), result };
}
