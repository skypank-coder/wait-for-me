import type { Heard } from "./split.ts"; import { phrasings } from "./phrase.ts"; import { lostWords } from "./words.ts";
export const MAX_SECONDS = 120;
type Job = { status: string; text: string | null; url: string | null; segments?: Heard[] };
const net = (): never => { throw new Error("We can't reach the server. Check your connection and try again."); };
const call = async (url: string, init?: RequestInit) => { const r = await fetch(url, init).catch(net), j = await r.json().catch(() => ({ error: "The server did not answer." })); if (!r.ok) throw new Error(j.error); return j; };
async function wait(kind: string, id: string): Promise<Job> {
  for (let i = 0; i < 90; i++) { const j: Job = await call(`/api/job?kind=${kind}&id=${id}`); if (j.status === "completed") return j; if (j.status === "failed" || j.status === "canceled") break; await new Promise(r => setTimeout(r, 1500)); }
  throw new Error("The signing service did not finish. Try again.");
}
/** Takes only the sound out of the video, on this device. The picture never leaves the browser. */
export async function soundOf(file: File): Promise<Blob | null> {
  const ctx = new OfflineAudioContext(1, 1, 16000); let a: AudioBuffer;
  try { a = await ctx.decodeAudioData(await file.arrayBuffer()); } catch { return null; }
  if (a.duration < .5) return null;
  const n = Math.min(a.length, (MAX_SECONDS + 1) * 16000), mix = new Float32Array(n); for (let c = 0; c < a.numberOfChannels; c++) { const d = a.getChannelData(c); for (let i = 0; i < n; i++) mix[i] += d[i] / a.numberOfChannels; }
  const v = new DataView(new ArrayBuffer(44 + n * 2)), str = (o: number, s: string) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, mix[i])) * 32767, true);
  return new Blob([v], { type: "audio/wav" });
}
export const listen = async (wav: Blob) => (await wait("listen", (await call("/api/job?kind=listen", { method: "POST", body: wav })).id)).segments ?? [];
const post = (kind: string, body: object) => call(`/api/job?kind=${kind}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
async function signStep(text: string) {
  const { id } = await post("sign", { text }); await wait("sign", id);
  // The service's own link dies after an hour, so take the clip itself.
  const r = await fetch(`/api/job?kind=clip&id=${id}`).catch(net); if (!r.ok) throw new Error("The signed clip did not load. Try again.");
  return { id, url: URL.createObjectURL(await r.blob()) };
}
/** How long the video is, and whether this browser can play it at all. */
export const lengthOf = (url: string) => new Promise<number>((ok, no) => {
  const v = document.createElement("video"), bad = () => no(new Error("This browser can't play that video. Save it as an MP4 and try again.")), t = setTimeout(bad, 15_000);
  v.preload = "metadata"; v.muted = true; v.onerror = bad;
  v.onloadedmetadata = () => { clearTimeout(t); if (!v.videoWidth) return bad(); if (Number.isFinite(v.duration)) return ok(v.duration); v.ondurationchange = () => Number.isFinite(v.duration) && ok(v.duration); v.currentTime = 1e7; };
  v.src = url;
});
async function readBack(clip: string, second = false): Promise<string | null> { try { const { id } = await post("read", { clip, second }); return (await wait("read", id)).text ?? ""; } catch { return null; } }

export interface Signed { url: string; say?: string; read?: string; check?: string[] }
/** Signs a step, has IRIS 5 read it back, and if words got lost tries another wording. Keeps the clip that lost the fewest. */
export async function signBest(text: string, on: (s: "signing" | "checking" | "again") => void): Promise<Signed> {
  const attempt = async (say: string, first?: boolean): Promise<Signed> => {
    const clip = await signStep(say); if (first) on("checking"); const now: Signed = { url: clip.url, say: say === text ? undefined : say }, read = await readBack(clip.id); if (read === null) return now;
    now.read = read; now.check = lostWords(text, read);
    // One reader can slip too. A word counts as lost only when a second reader misses it as well.
    if (now.check.length) { const other = await readBack(clip.id, true); if (other !== null) { const lost = lostWords(text, other); if (lost.length < now.check.length) now.read = other; now.check = now.check.filter(w => lost.includes(w)); } }
    return now;
  };
  const [start, ...others] = phrasings(text), lost = (s: Signed) => s.check?.length ?? 99; on("signing"); let best = await attempt(start, true); if (!best.check?.length || !others.length) return best;
  on("again"); for (const r of await Promise.allSettled(others.map(s => attempt(s)))) { if (r.status === "rejected") continue; const worse = lost(r.value) < lost(best) ? best : r.value; if (worse === best) best = r.value; URL.revokeObjectURL(worse.url); }
  return best;
}
