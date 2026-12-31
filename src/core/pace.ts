/** How fast a lesson plays. "Easy" is the default: signing and folds at full speed are too quick to learn from. */
export type Pace = "slow" | "easy" | "full";
export const PACES: Record<Pace, { name: string; sign: number; show: number }> = { slow: { name: "Slow", sign: .35, show: .5 }, easy: { name: "Easy", sign: .5, show: .75 }, full: { name: "Full", sign: 1, show: 1 } };
/** Still moments, in ms: before a clip moves, after signing ends, and between repeats of the action. */
export const BEAT = { before: 800, after: 900, repeat: 1800 };
export const nextPace = (p: Pace): Pace => p === "easy" ? "slow" : p === "slow" ? "full" : "easy";
export const slower = (p: Pace): Pace => p === "full" ? "easy" : "slow";
const KEY = "wait-for-me:pace";
export function savedPace(): Pace { try { const p = localStorage.getItem(KEY); return p && p in PACES ? p as Pace : "easy"; } catch { return "easy"; } }
export function savePace(p: Pace) { try { localStorage.setItem(KEY, p); } catch { /* it still applies until the page closes */ } }
