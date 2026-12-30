import type { Lesson } from "./lesson.ts";
/** Your own lessons stay in this browser: the video, the steps and the signed clips. Nothing here is uploaded. */
interface Kept { id: string; title: string; at: number; video: Blob; steps: { text: string; from: number; to: number; check?: string[]; read?: string; clip: Blob }[] }
export interface Saved { id: string; title: string; steps: number }

const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("wait-for-me", 1); r.onupgradeneeded = () => r.result.createObjectStore("lessons", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try { return await new Promise<T>((ok, no) => { const t = db.transaction("lessons", mode), r = fn(t.objectStore("lessons")); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); }
}
const blob = async (url: string) => (await fetch(url)).blob();

export async function keep(l: Lesson): Promise<string> {
  const id = l.id ?? crypto.randomUUID(), video = await blob(l.video);
  const steps = await Promise.all(l.steps.map(async s => ({ text: s.text, from: s.from, to: s.to, check: s.check, read: s.read, clip: await blob(s.sign) })));
  await run("readwrite", s => s.put({ id, title: l.title, at: Date.now(), video, steps } satisfies Kept)); return id;
}
export const list = async (): Promise<Saved[]> => (await run<Kept[]>("readonly", s => s.getAll())).sort((a, b) => b.at - a.at).map(k => ({ id: k.id, title: k.title, steps: k.steps.length }));
export async function take(id: string): Promise<Lesson | null> {
  const k = await run<Kept | undefined>("readonly", s => s.get(id)); if (!k) return null;
  return { id, title: k.title, video: URL.createObjectURL(k.video), steps: k.steps.map(({ clip, ...s }) => ({ ...s, sign: URL.createObjectURL(clip) })) };
}
export const forget = (id: string) => run("readwrite", s => s.delete(id));
