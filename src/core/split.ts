import type { Step } from "./lesson.ts";
export interface Heard { start: number; end: number; text: string }

const CUE = /^(and )?(now|next|then|after that|first|second|third|finally|last|lastly|step \w+)\b/i;
const FILLER = /^(okay|ok|so|um|uh|alright|all right|well|and|and then|now|then|next|finally|lastly|(?:first|second|third|last)(?=,))[,.]?\s+/i;
const clean = (t: string) => { let s = t.trim().replace(/\s+/g, " "); for (let i = 0; i < 3; i++) s = s.replace(FILLER, ""); s = s[0]?.toUpperCase() + s.slice(1); return /[.!?]$/.test(s) ? s : s + "."; };

/** Splits what was said in a how-to into steps. A new step starts at a cue word, or after a pause that follows a full sentence. */
export function split(heard: Heard[], duration: number): Step[] {
  const parts: Heard[] = heard.flatMap(h => {
    const bits = h.text.match(/[^.!?]+[.!?]*/g)?.map(s => s.trim()).filter(Boolean) ?? [];
    const total = bits.reduce((n, b) => n + b.length, 0) || 1; let t = h.start;
    return bits.map(text => { const end = t + (h.end - h.start) * text.length / total, p = { start: t, end, text }; t = end; return p; });
  });
  const groups: Heard[] = [];
  for (const p of parts) {
    const g = groups.at(-1), n = p.text.split(" ").length;
    const starts = !g || CUE.test(p.text) || (p.start - g.end >= 1.2 && /[.!?]$/.test(g.text));
    const full = g && (g.text + p.text).length > 130 && n > 2;
    if (starts || full) groups.push({ ...p }); else { g.text += " " + p.text; g.end = p.end; }
  }
  return groups.filter(g => g.text.split(" ").length > 2).map((g, i, all) => ({ text: clean(g.text), sign: "", from: i ? round(g.start) : 0, to: round(Math.max(g.start + 1, all[i + 1]?.start ?? duration)) }));
}
export const MAX_STEPS = 14;
/** Cuts one step in two where the video is now. Returns the same list if that would leave a piece under a second. */
export function cut<T extends { text: string; from: number; to: number }>(steps: T[], at: number, make: (s: { text: string; from: number; to: number }) => T): T[] {
  const i = steps.findIndex(s => at >= s.from + 1 && at <= s.to - 1); if (i < 0 || steps.length >= MAX_STEPS) return steps;
  return [...steps.slice(0, i), { ...steps[i], to: round(at) }, make({ text: "", from: round(at), to: steps[i].to }), ...steps.slice(i + 1)];
}
const round = (n: number) => Math.round(n * 100) / 100;
