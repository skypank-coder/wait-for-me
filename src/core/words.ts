import type { Step } from "./lesson.ts";

const STOP = new Set("a an the i it its is are was be am to of in on at and or so do does did can could you your me my we us this that these there here what which where how why when who with for from then now have has had will would should go get got take make please just into up them him her".split(" "));
const SAME: Record<string, string> = { flip: "turn", over: "turn", rotate: "turn", crease: "fold", bend: "fold", tip: "corner", point: "corner", edge: "side", layer: "flap", squeeze: "open", push: "open", spread: "open", glass: "cup", place: "put", bicycle: "bike" };
export const stem = (w: string) => { const s = w.replace(/(ing|ed|es|s)$/, m => (w.length - m.length >= 3 ? "" : m)); return SAME[s] ?? SAME[w] ?? s; };
export const words = (t: string) => (t.toLowerCase().replace(/[’']/g, "'").match(/[a-z']+|\d+/g) ?? []).filter(w => !STOP.has(w)).map(stem);

/** One letter wrong, missing or extra. Names of things are often fingerspelled, so "bean" can be read as "Ben". */
const slip = (a: string, b: string): boolean => { if (Math.min(a.length, b.length) < 3 || Math.abs(a.length - b.length) > 1 || a === b) return false; let i = 0; while (a[i] === b[i]) i++; return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1); };

export type Answer = { kind: "again" | "slow" | "next" | "back" } | { kind: "step"; step: number; /** another step that fits about as well: ask, do not guess */ or?: number } | { kind: "unknown" };

/** Finds the moment in the video that answers a question. It only ever points at the video; it never writes an answer. */
export function answer(question: string, steps: Pick<Step, "text">[], current: number): Answer {
  const q = question.toLowerCase();
  if (!/[a-z]/.test(q)) return { kind: "unknown" };
  const num = q.match(/\bstep (\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/);
  if (num) { const n = +num[1] || ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"].indexOf(num[1]) + 1; if (n >= 1 && n <= steps.length) return { kind: "step", step: n - 1 }; }
  if (/\bslow(er|ly)?\b|too fast/.test(q)) return { kind: "slow" };
  if (/\b(go|step|move) back\b|\bprevious\b|\bstep before\b/.test(q)) return { kind: "back" };

  // Words that name something in this lesson beat general phrases like "show me again".
  const docs = steps.map(s => new Set(words(s.text)));
  const idf = (w: string) => { const n = docs.filter(d => d.has(w)).length; return n ? Math.log(1 + steps.length / n) : 0; };
  // "left corner" and "left side" are different places, so word pairs count too.
  const pairs = (t: string) => { const w = words(t); return w.slice(1).map((x, i) => w[i] + " " + x); };
  const askedPairs = pairs(q), docPairs = steps.map(s => new Set(s.text.split(/[.!?]/).flatMap(pairs)));
  const known = [...new Set(docs.flatMap(d => [...d]))];
  // Only for a word the lesson does not have, and only when a single lesson word is that close.
  const mend = (w: string) => { if (known.includes(w)) return w; const near = known.filter(k => slip(w, k)); return near.length === 1 && w[0] === near[0][0] ? near[0] : w; };
  const asked = [...new Set(words(q).map(mend))];
  const scores = docs.map((d, i) => asked.reduce((s, w) => s + (d.has(w) ? idf(w) : 0), 0) + askedPairs.filter(p => docPairs[i].has(p)).length + (i === current ? 0.35 : 0));
  const top = Math.max(...scores), best = scores.indexOf(top);
  if (top - (best === current ? 0.35 : 0) > 0) {
    const rest = scores.map((s, i) => (i === best ? -1 : s - (i === current ? 0.35 : 0))), next = Math.max(...rest);
    return next > 0 && top - (best === current ? 0.35 : 0) - next < 0.5 ? { kind: "step", step: best, or: rest.indexOf(next) } : { kind: "step", step: best };
  }

  if (/\bagain\b|\brepeat\b|one more time|missed|(don't|didn't|do not|did not) (get|see|understand|follow)|confus|show me/.test(q)) return { kind: "again" };
  if (/\bnext\b|\bcontinue\b|\bi'?m (done|ready|finished)\b|\bfinished\b|\bgo on\b/.test(q)) return { kind: "next" };
  return { kind: "unknown" };
}

// These are the words that ruin a how-to when they come out wrong.
const EXACT = new Set("left right top bottom front back up down over under inside outside not never before after half twice both one two three four five six seven eight nine ten".split(" "));
/** Compares what we asked the signer to say with what IRIS 5 read back. Returns the words to look at. */
export function lostWords(said: string, read: string): string[] {
  const got = new Set((read.toLowerCase().match(/[a-z]+|\d+/g) ?? []).flatMap(w => [w, stem(w)]));
  const want = (said.toLowerCase().match(/[a-z]+|\d+/g) ?? []).filter(w => EXACT.has(w) || !STOP.has(w));
  return [...new Set(want.filter(w => !got.has(w) && !got.has(stem(w))))];
}
