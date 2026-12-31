import { describe, expect, it } from "vitest";
import { firstTurn, move, type Move } from "./lesson.ts";
import { classify, LINE, lineFor, LookGate, type Look } from "./look.ts";
import { phrasings } from "./phrase.ts";
import { answer, lostWords } from "./words.ts";
import { cut, split } from "./split.ts";
import { nextPace, PACES, slower, type Pace } from "./pace.ts";

const cup = ["Fold the bottom corner up to the top corner.", "Take the right corner. Fold it to the left side.", "Take the left corner. Fold it to the right side.", "Fold the front flap down.", "Turn the paper over. Fold the flap down.", "Now open the cup."].map(text => ({ text }));

describe("turns", () => {
  it("goes signer, action, hands, then the next step", () => {
    let t = firstTurn; const seen = [t.phase];
    for (const d of ["signed", "shown", "next"] as const) { t = move(t, { do: d }, 6); seen.push(t.phase); }
    expect(seen).toEqual(["sign", "show", "yours", "sign"]); expect(t.step).toBe(1);
  });
  it("ignores a late clip ending from another turn", () => { const t = { ...firstTurn, phase: "yours" as const }; expect(move(t, { do: "signed" }, 6)).toBe(t); });
  it("finishes, and can come back from the end", () => { const d = move({ ...firstTurn, step: 5, phase: "yours" }, { do: "next" }, 6); expect(d.phase).toBe("done"); expect(move(d, { do: "back" }, 6)).toMatchObject({ step: 5, phase: "sign" }); });
  it("stays inside the lesson", () => { for (const m of [{ do: "back" }, { do: "goto", step: -4 }] as Move[]) expect(move(firstTurn, m, 6).step).toBe(0); expect(move(firstTurn, { do: "goto", step: 99 }, 6).step).toBe(5); });
});

describe("looking", () => {
  const run = (g: LookGate, look: Look, from: number, ms: number) => { for (let t = from; t <= from + ms; t += 33) g.feed(look, t); return from + ms + 1; };
  it("does not go on until you have looked down and back up", () => { const g = new LookGate(); g.arm(0); run(g, "screen", 0, 6000); expect(g.progress).toBe(0); });
  it("goes on when you stay looking up", () => { const g = new LookGate(); g.arm(0); let t = run(g, "hands", 0, 3000); expect(g.away).toBe(true); t = run(g, "screen", t, 4000); expect(g.progress).toBeLessThan(1); run(g, "screen", t, 1700); expect(g.progress).toBe(1); });
  it("treats a quick glance as checking the picture", () => { const g = new LookGate(); g.arm(0); let t = run(g, "hands", 0, 3000); t = run(g, "screen", t, 1000); expect(g.progress).toBeGreaterThan(0); expect(g.progress).toBeLessThan(1); run(g, "hands", t, 800); expect(g.progress).toBe(0); });
  it("ignores a blink", () => { const g = new LookGate(); g.arm(0); let t = run(g, "screen", 0, 1000); run(g, "hands", t, 200); expect(g.away).toBe(false); });
  it("counts leaving the camera as away", () => { const g = new LookGate(); g.arm(0); run(g, "gone", 0, 900); expect(g.away).toBe(true); });
  it("measures against each person's own resting face", () => { const b = { eyesDown: .3, nose: .55 }; expect(classify({ eyesDown: .35, nose: .56 }, b)).toBe("screen"); expect(classify({ eyesDown: .7, nose: .62 }, b)).toBe("hands"); expect(classify(null, b)).toBe("gone"); });
});

describe("looking, for each person", () => {
  it("fits the line to a small look down, and never above the usual one", () => { expect(lineFor([.3, .32, .31])).toBeCloseTo(.186); expect(lineFor([.9, 1, 1.1])).toBe(LINE); expect(lineFor([])).toBe(LINE); expect(lineFor([.2])).toBe(.18); });
  it("does not go on by itself after a long pause", () => { const g = new LookGate(); g.arm(0); for (let t = 0; t < 2000; t += 33) g.feed("hands", t); for (let t = 2000; t < 3000; t += 33) g.feed("screen", t); const was = g.progress; g.hold(60000); g.feed("screen", 60033); expect(g.progress - was).toBeLessThan(.05); });
});

describe("saying it another way", () => {
  it.each([
    ["Fold the bottom corner to the top.", "Take the bottom corner and fold it up to the top."],
    ["Chop two onions and fry them in oil.", "Take two onions and chop them, then fry them in oil."],
    ["Fold the front flap down.", "Take the front flap and fold it down."],
    ["Loosen the bolts. Then lift the bike.", "Take the bolts and loosen them, then take the bike and lift it."],
    ["Add three eggs. Mix them.", "Add three eggs, then mix them."],
    ["Turn the paper over.", "Turn the paper over."],
  ])("%s", (said, first) => expect(phrasings(said)[0]).toBe(first));
  it("always keeps the writer's own words as a choice, within the limit", () => { for (const s of ["Fold the bottom corner to the top.", "Is it hot?", "Mix", "x".repeat(200), "Add 2.5 cups of flour. Stir."]) { const p = phrasings(s); expect(p).toContain(s); expect(p.length).toBeLessThanOrEqual(3); p.forEach(x => expect(x.length).toBeLessThanOrEqual(200)); } });
  it("never drops a word that matters", () => { for (const s of ["Fold the left corner to the right side. Do not press it.", "Cut two carrots in half, then wash the knife."]) for (const p of phrasings(s)) expect(lostWords(s, p)).toEqual([]); });
});

describe("questions", () => {
  // Every line below is something IRIS 5 really returned in our tests, mistakes included.
  it.each([["What do I do with the left corner?", 0, 2], ["How do I open a cup?", 1, 5], ["Which corner do I turn at?", 1, 1]])("%s", (q, now, step) => { const a = answer(q, cup, now); expect(a.kind).toBe("step"); if (a.kind === "step" && q !== "Which corner do I turn at?") expect(a.step).toBe(step); });
  it.each([["Can you show me again?", "again"], ["I don't understand.", "again"], ["Slower please", "slow"], ["Go back.", "back"], ["I'm ready.", "next"], ["What is the capital of France?", "unknown"], ["", "unknown"]])("%s is %s", (q, k) => expect(answer(q, cup, 2).kind).toBe(k));
  it("asks when a misread question fits two steps", () => { const a = answer("What do I do with the left lead?", cup, 1); expect(a).toMatchObject({ kind: "step" }); if (a.kind === "step") expect([a.step, a.or].sort()).toEqual([1, 2]); });
  it("does not ask when one step clearly fits", () => expect(answer("What do I do with the left corner?", cup, 1)).toEqual({ kind: "step", step: 2 }));
  it("finds a step by number", () => expect(answer("Show me step four", cup, 0)).toEqual({ kind: "step", step: 3 }));
});

describe("read-back", () => {
  it("passes a good reading", () => expect(lostWords("Fold the front flap down.", "Fold the front flap down.")).toEqual([]));
  it("catches a wrong shape", () => expect(lostWords("Fold the paper in half to make a triangle.", "Fold the paper in half to make a square.")).toEqual(["triangle"]));
  it("catches a wrong amount and side", () => expect(lostWords("Add 2 cups on the left.", "Add 3 cups on the right.")).toEqual(["2", "left"]));
});

describe("pace", () => {
  it("goes round all speeds, and slower never speeds up", () => { let p: Pace = "easy"; const seen: Pace[] = [p]; for (let i = 0; i < 3; i++) seen.push(p = nextPace(p)); expect(seen).toEqual(["easy", "slow", "full", "easy"]); for (const k of Object.keys(PACES) as Pace[]) expect(PACES[slower(k)].sign).toBeLessThanOrEqual(PACES[k].sign); });
});

describe("splitting", () => {
  it("cuts at cues and pauses, and covers the video", () => {
    const s = split([{ start: 1, end: 3, text: "Okay, first take a square of paper." }, { start: 3.2, end: 6, text: "Now fold it in half. Press the edge." }, { start: 9, end: 11, text: "Turn it over." }], 14);
    expect(s.map(x => x.text)).toEqual(["First take a square of paper.", "Fold it in half. Press the edge.", "Turn it over."]);
    expect(s[0].from).toBe(0); expect(s.at(-1)!.to).toBe(14); s.forEach(x => expect(x.to).toBeGreaterThan(x.from));
  });
  it("copes with silence", () => expect(split([], 10)).toEqual([]));
});

describe("marking steps yourself", () => {
  const one = [{ text: "", from: 0, to: 30 }], make = (s: { text: string; from: number; to: number }) => s;
  it("cuts where the video is and covers all of it", () => { const s = cut(cut(one, 10, make), 20, make); expect(s.map(x => [x.from, x.to])).toEqual([[0, 10], [10, 20], [20, 30]]); });
  it("refuses a sliver", () => { expect(cut(one, .4, make)).toBe(one); expect(cut(one, 29.8, make)).toBe(one); });
  it("stops at the step limit", () => { let s = one; for (let i = 1; i < 25; i++) s = cut(s, i, make); expect(s.length).toBe(14); });
});

describe("the bean lesson", () => {
  const steps = ["Fill the flower pot with dirt.", "Make a hole in the dirt with your finger.", "Put the bean in the hole.", "Cover the bean with dirt.", "Pour a little water on the soil.", "Put the flower pot near a window."].map(text => ({ text }));
  it.each([["Where do I put the bean?", 2], ["How much water should I give him?", 4], ["How do I cover it?", 3]])("%s", (q, step) => expect(answer(q, steps, 0)).toMatchObject({ kind: "step", step }));
  it("allows for one fingerspelled letter", () => { const a = answer("Where does Ben go?", steps, 0); expect(a.kind).toBe("step"); if (a.kind === "step") expect([a.step, a.or].sort()).toEqual([2, 3]); });
  it("admits what the video does not say", () => expect(answer("How many days does it take her to grow?", steps, 0).kind).toBe("unknown"));
});
