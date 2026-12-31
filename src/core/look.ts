export type Look = "screen" | "hands" | "gone";

/** Turns jittery per-frame guesses into two calm facts: are you away, and have you come back to go on? */
export class LookGate {
  static AWAY_MS = 400; static BACK_MS = 200; static WORK_MS = 700; static REST_MS = 250; /** long enough to look up and check the picture without being sent on */ static HOLD_MS = 5000;
  away = false; worked = false; progress = 0;
  private raw: Look = "screen"; private since = 0; private awayAt = 0; private last = 0; private backAt = 0;

  /** Call when a new turn starts, so an earlier look down does not count for it. */
  arm(now: number) { this.worked = false; this.progress = 0; this.awayAt = this.backAt = now; this.last = now; }

  feed(look: Look, now: number) {
    const l = look === "screen" ? "screen" : "hands";
    if (l !== this.raw) { this.raw = l; this.since = now; }
    const steady = now - this.since;
    if (!this.away && l === "hands" && steady >= LookGate.AWAY_MS) { this.away = true; this.awayAt = this.since; }
    if (this.away && l === "screen" && steady >= LookGate.BACK_MS) { this.away = false; this.backAt = now; }
    if (this.away && now - this.awayAt >= LookGate.WORK_MS) this.worked = true;
    // A quick glance up is only a check of the picture. Staying up fills the fold; looking down empties it.
    const dt = Math.max(0, now - this.last); this.last = now;
    if (this.worked && !this.away && l === "screen" && now - this.backAt >= LookGate.REST_MS) this.progress = Math.min(1, this.progress + dt / LookGate.HOLD_MS);
    else if (this.away || l === "hands") this.progress = Math.max(0, this.progress - dt / 350);
    return this;
  }
}

export interface FacePose { eyesDown: number; nose: number }
/** How far the face points down, compared with how this person looks at this screen. */
export function classify(p: FacePose | null, base: FacePose): Look {
  if (!p) return "gone";
  return (p.eyesDown - base.eyesDown) + 3.2 * (p.nose - base.nose) > 0.34 ? "hands" : "screen";
}
export function median(poses: FacePose[]): FacePose {
  const mid = (k: keyof FacePose) => poses.map(p => p[k]).sort((a, b) => a - b)[poses.length >> 1] ?? 0;
  return { eyesDown: mid("eyesDown"), nose: mid("nose") };
}
