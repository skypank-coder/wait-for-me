import type { Lesson } from "./lesson.ts";
/** Your own lessons stay in this browser: the video, the steps and the signed clips. Nothing here is uploaded. */
interface Kept { id: string; title: string; at: number; video: Blob; steps: { text: string; from: number; to: number; check?: string[]; read?: string; say?: string; clip: Blob }[] }
export interface Saved { id: string; title: string; steps: number }

const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("wait-for-me", 1); r.onupgradeneeded = () => r.result.createObjectStore("lessons", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try { return await new Promise<T>((ok, no) => { const t = db.transaction("lessons", mode), r = fn(t.objectStore("lessons")); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); }
}
const blob = async (url: string) => (await fetch(url)).blob();

export async function keep(l: Lesson): Promise<string> {
  const id = l.id ?? crypto.randomUUID(), video = await blob(l.video);
  const steps = await Promise.all(l.steps.map(async s => ({ text: s.text, from: s.from, to: s.to, check: s.check, read: s.read, say: s.say, clip: await blob(s.sign) })));
  await run("readwrite", s => s.put({ id, title: l.title, at: Date.now(), video, steps } satisfies Kept)); return id;
}
export const list = async (): Promise<Saved[]> => (await run<Kept[]>("readonly", s => s.getAll())).sort((a, b) => b.at - a.at).map(k => ({ id: k.id, title: k.title, steps: k.steps.length }));
export async function take(id: string): Promise<Lesson | null> {
  const k = await run<Kept | undefined>("readonly", s => s.get(id)); if (!k) return null;
  return { id, title: k.title, video: URL.createObjectURL(k.video), steps: k.steps.map(({ clip, ...s }) => ({ ...s, sign: URL.createObjectURL(clip) })) };
}
export const forget = (id: string) => run("readwrite", s => s.delete(id));

/** One lesson as one file, to send to someone. Layout: a mark, the length of the text part, the text part, then the videos. */
const MARK = "WFM1";
type Card = { title: string; steps: { text: string; from: number; to: number; check?: string[]; read?: string; say?: string; size: number; type: string }[]; video: { size: number; type: string } };
export async function pack(id: string): Promise<File | null> {
  const k = await run<Kept | undefined>("readonly", s => s.get(id)); if (!k) return null;
  const card: Card = { title: k.title, video: { size: k.video.size, type: k.video.type }, steps: k.steps.map(({ clip, ...s }) => ({ ...s, size: clip.size, type: clip.type })) };
  const text = new TextEncoder().encode(JSON.stringify(card)), head = new Uint8Array(8); head.set(new TextEncoder().encode(MARK)); new DataView(head.buffer).setUint32(4, text.length);
  return new File([head, text, k.video, ...k.steps.map(s => s.clip)], (k.title.replace(/[^\p{L}\p{N} ]+/gu, "").trim() || "lesson") + ".waitforme", { type: "application/octet-stream" });
}
/** Opens a lesson file. It came from someone else, so every number and word in it is checked first. */
export async function unpack(file: Blob): Promise<string> {
  const bad = new Error("That is not a Wait for Me lesson, or the file is damaged. Ask for it again."); if (file.size > 500e6 || file.size < 20) throw bad;
  const head = await file.slice(0, 8).arrayBuffer(); if (new TextDecoder().decode(head.slice(0, 4)) !== MARK) throw bad;
  const n = new DataView(head).getUint32(4); if (n > 200_000) throw bad;
  let c: Card; try { c = JSON.parse(await file.slice(8, 8 + n).text()); } catch { throw bad; }
  const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0, str = (x: unknown, max: number) => typeof x === "string" ? x.slice(0, max) : undefined, kind = (t: unknown) => typeof t === "string" && /^video\/[\w.+-]+$/.test(t) ? t : "video/mp4";
  if (!c || !num(c.video?.size) || !Array.isArray(c.steps) || !c.steps.length || c.steps.length > 14 || c.steps.some(s => !s || !num(s.size) || !s.size || !num(s.from) || !num(s.to) || s.to <= s.from || typeof s.text !== "string")) throw bad;
  if (8 + n + c.video.size + c.steps.reduce((a, s) => a + s.size, 0) !== file.size) throw bad;
  let at = 8 + n; const next = (size: number, type: unknown) => file.slice(at, at += size, kind(type)), id = crypto.randomUUID();
  const video = next(c.video.size, c.video.type), steps = c.steps.map(s => ({ text: s.text.slice(0, 200), from: s.from, to: s.to, read: str(s.read, 400), say: str(s.say, 200), check: Array.isArray(s.check) ? s.check.filter(w => typeof w === "string").slice(0, 40).map(w => w.slice(0, 40)) : undefined, clip: next(s.size, s.type) }));
  await run("readwrite", s => s.put({ id, title: str(c.title, 60) || "A lesson", at: Date.now(), video, steps } satisfies Kept)); return id;
}
