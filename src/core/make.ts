import type { Heard } from "./split.ts";
export const MAX_SECONDS = 120;
type Job = { status: string; text: string | null; url: string | null; segments?: Heard[] };
const call = async (url: string, init?: RequestInit) => { const r = await fetch(url, init), j = await r.json().catch(() => ({ error: "The server did not answer." })); if (!r.ok) throw new Error(j.error); return j; };
async function wait(kind: string, id: string): Promise<Job> {
  for (let i = 0; i < 90; i++) { const j: Job = await call(`/api/job?kind=${kind}&id=${id}`); if (j.status === "completed") return j; if (j.status === "failed" || j.status === "canceled") break; await new Promise(r => setTimeout(r, 1500)); }
  throw new Error("The signing service did not finish. Try again.");
}
/** Takes only the sound out of the video, on this device. The picture never leaves the browser. */
export async function soundOf(file: File): Promise<Blob> {
  const ctx = new OfflineAudioContext(1, 1, 16000); let a: AudioBuffer;
  try { a = await ctx.decodeAudioData(await file.arrayBuffer()); } catch { throw new Error("This video has no sound we can read. Use one where someone says the steps aloud."); }
  if (a.duration > MAX_SECONDS + 1) throw new Error("Use a video of up to 2 minutes.");
  const n = a.length, mix = new Float32Array(n); for (let c = 0; c < a.numberOfChannels; c++) { const d = a.getChannelData(c); for (let i = 0; i < n; i++) mix[i] += d[i] / a.numberOfChannels; }
  const v = new DataView(new ArrayBuffer(44 + n * 2)), str = (o: number, s: string) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, mix[i])) * 32767, true);
  return new Blob([v], { type: "audio/wav" });
}
export const listen = async (wav: Blob) => (await wait("listen", (await call("/api/job?kind=listen", { method: "POST", body: wav })).id)).segments ?? [];
const post = (kind: string, body: object) => call(`/api/job?kind=${kind}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
export async function signStep(text: string) { const { id } = await post("sign", { text }); const j = await wait("sign", id); return { id, url: j.url! }; }
export async function readBack(clip: string) { const { id } = await post("read", { clip }); return (await wait("read", id)).text ?? ""; }
