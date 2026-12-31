import { useEffect, useRef, useState } from "react";
export type Tone = "sign" | "show" | "yours" | "ask" | "done";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The whole screen is a sheet of paper. Its colour says whose turn it is, so you can catch it while looking down. */
export function Field({ tone, next, lift = 0 }: { tone: Tone; next?: Tone; lift?: number }) {
  const [base, setBase] = useState(tone), [over, setOver] = useState<Tone | null>(null), el = useRef<HTMLDivElement>(null), p = useRef(0);
  const set = (v: number) => { p.current = v; const s = el.current?.style; s?.setProperty("--p", v.toFixed(4)); s?.setProperty("visibility", v > 0 ? "visible" : "hidden"); };
  useEffect(() => { if (tone === base && !over) set(lift * .46); }, [lift, tone, base, over]);
  useEffect(() => {
    if (tone === base) return;
    setOver(tone); if (calm()) { setBase(tone); setOver(null); set(0); return; }
    const from = p.current, t0 = performance.now(), ms = 620 * (1 - from * .5); let done = false;
    const end = () => { if (done) return; done = true; setBase(tone); setOver(null); set(0); };
    const step = (t: number) => { if (done) return; const k = Math.min(1, Math.max(0, (t - t0) / ms)); set(from + (1 - from) * (1 - Math.pow(1 - k, 3))); k < 1 ? requestAnimationFrame(step) : end(); };
    requestAnimationFrame(step); const guard = setTimeout(end, ms + 150);
    return () => { clearTimeout(guard); end(); };
  }, [tone]);
  return <div className="field" data-tone={base} aria-hidden="true"><div ref={el} className="sheet" style={{ visibility: "hidden" }}><i data-tone={over ?? next ?? base} /><b /></div></div>;
}
