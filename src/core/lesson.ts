export interface Step { text: string; sign: string; from: number; to: number; check?: string[] }
export interface Lesson { title: string; video: string; steps: Step[]; sample?: boolean }

export type Phase = "sign" | "show" | "yours" | "done";
export interface Turn { step: number; phase: Phase; /** changes on every replay, so the same clip starts over */ take: number; slow: boolean }
export type Move = { do: "signed" | "shown" | "next" | "back" | "again" | "slow" } | { do: "goto"; step: number };

export const firstTurn: Turn = { step: 0, phase: "sign", take: 0, slow: false };

/** Whose turn is it? One thing to look at, always: the signer, then the action, then your own hands. */
export function move(t: Turn, m: Move, count: number): Turn {
  const at = (step: number, slow = false): Turn => ({ step: Math.max(0, Math.min(count - 1, step)), phase: "sign", take: t.take + 1, slow });
  switch (m.do) {
    case "signed": return t.phase === "sign" ? { ...t, phase: "show" } : t;
    case "shown": return t.phase === "show" ? { ...t, phase: "yours" } : t;
    case "next": return t.phase === "done" ? t : t.step + 1 >= count ? { ...t, phase: "done", take: t.take + 1 } : at(t.step + 1);
    case "back": return at(t.phase === "done" ? count - 1 : t.step - 1);
    case "again": return at(t.step);
    case "slow": return at(t.step, true);
    case "goto": return at(m.step);
  }
}
