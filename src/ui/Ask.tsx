import { useEffect, useRef, useState } from "react";
import { ask, type Asking, type AskState } from "../core/live.ts";
import { answer, type Answer } from "../core/words.ts";
import { file, PREVIEW } from "../core/preview.ts";
import type { Sample, Step } from "../core/lesson.ts";
import { Clip } from "./Clip.tsx";

const SAY: Record<AskState, string> = { connecting: "Getting ready to watch you", ready: "Sign your question", signing: "Watching you sign", reading: "Reading your signing" };

export function Ask({ steps, current, camera, asks, onAnswer, onClose }: { steps: Step[]; current: number; camera: MediaStream | null; asks?: Sample["asks"]; onAnswer(a: Answer): void; onClose(): void }) {
  const [state, setState] = useState<AskState | "choose" | "heard">(camera ? "connecting" : "choose"), [text, setText] = useState(""), [error, setError] = useState(""), [found, setFound] = useState<Answer | null>(null), [typed, setTyped] = useState("");
  const live = useRef<Asking | null>(null), view = useRef<HTMLVideoElement>(null), stopDraw = useRef(() => {}), alive = useRef(true), title = useRef<HTMLHeadingElement>(null);

  const understand = (t: string) => { setText(t); setFound(answer(t, steps, current)); setState("heard"); };
  const run = (track: MediaStreamTrack, onReady?: () => void) => {
    live.current?.cancel(); setError(""); setText(""); setFound(null);
    const a = ask(track, { state: s => { if (live.current !== a || !alive.current) return; setState(s); if (s === "ready") onReady?.(); }, text: t => live.current === a && setText(t) }, !onReady); live.current = a;
    a.result.then(t => { if (live.current === a && alive.current) t.trim() ? understand(t) : (setState("choose"), setError("No signing came through. Keep your hands and face in view, then try again.")); })
      .catch(e => { if (live.current === a && alive.current && e.name !== "AbortError") { setState("choose"); setError(e.message); } });
  };
  const withCamera = async () => {
    try { const s = camera ?? await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" } }); if (view.current) { view.current.srcObject = s; view.current.play().catch(() => {}); } if (!camera) { const old = stopDraw.current; stopDraw.current = () => { old(); s.getTracks().forEach(t => t.stop()); }; } setState("connecting"); run(s.getVideoTracks()[0]); }
    catch { setError("The camera is off. Allow it in your browser, or pick a sample question."); }
  };
  const withSample = (name: string, recorded: string) => {
    const v = view.current!; stopDraw.current(); v.srcObject = null; v.src = file(`ask/${name}.mp4`); v.load();
    if (PREVIEW) { setError(""); setState("signing"); v.onended = () => { setState("reading"); setTimeout(() => alive.current && understand(recorded), 900); }; v.play().catch(() => understand(recorded)); return; }
    const c = document.createElement("canvas"); c.width = 626; c.height = 512; const g = c.getContext("2d")!; let on = true;
    const draw = () => { if (!on) return; if (v.readyState >= 2) g.drawImage(v, 0, 0); setTimeout(draw, 33); }; draw(); stopDraw.current = () => { on = false; };
    setState("connecting"); v.onended = () => setTimeout(() => live.current?.finish(), 500);
    run(c.captureStream(30).getVideoTracks()[0], () => { v.currentTime = 0; v.play(); });
  };
  useEffect(() => { alive.current = true; title.current?.focus(); if (camera) withCamera(); return () => { alive.current = false; live.current?.cancel(); stopDraw.current(); }; }, []);

  // On the window: the focused field goes away when a question is sent
  useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; addEventListener("keydown", esc); return () => removeEventListener("keydown", esc); }, [onClose]);
  // A clear answer opens by itself, so a learner with busy hands need not press anything.
  useEffect(() => { if (state !== "heard" || !found || found.kind === "unknown" || (found.kind === "step" && found.or !== undefined)) return; const t = setTimeout(() => onAnswer(found), 3600); return () => clearTimeout(t); }, [state, found]);
  const busy = state !== "choose" && state !== "heard";
  const two = found?.kind === "step" && found.or !== undefined ? [found.step, found.or].sort((a, b) => a - b) : null;
  const where = found?.kind === "step" ? `Step ${found.step + 1}: ${steps[found.step].text}` : found?.kind === "again" ? "Showing this step again" : found?.kind === "slow" ? "Showing this step slowly" : found?.kind === "next" ? "Going to the next step" : found?.kind === "back" ? "Going back one step" : "";

  // A new answer starts at the top, also on a phone where this panel scrolls
  const box = useRef<HTMLElement>(null); useEffect(() => { box.current?.scrollTo(0, 0); }, [state]);

  return <section ref={box} className="ask" aria-label="Ask a question">
    <div className="ask-view" data-heard={state === "heard" || undefined}>
      <video ref={view} muted playsInline className={camera ? "mirror" : ""} hidden={state === "heard" || state === "choose"} />
      {state === "choose" && <p className="ask-empty">Your question appears here while you sign.</p>}
      {state === "heard" && (found?.kind === "unknown" ? <Clip src={file("signs/unknown.mp4")} className="on-blue" label="Signer: I can't find the answer in this video." /> : <p className="ask-read">{text}</p>)}
    </div>
    <div className="ask-side">
      <h2 ref={title} tabIndex={-1} aria-live="polite">{state === "heard" ? (found?.kind === "unknown" ? "That isn't in this video" : two ? "Which step do you mean?" : "Here is what we read") : state === "choose" ? "Ask in ASL" : SAY[state]}</h2>
      {busy && <><p className="ask-live" aria-live="polite">{text || (state === "ready" ? "Stop signing when you are done. It will notice." : " ")}</p>
        <div className="row"><button className="solid" hidden={PREVIEW} onClick={() => live.current?.finish()} disabled={state === "connecting" || state === "reading"}>I'm done signing</button><button className="plain" onClick={onClose}>Close</button></div></>}
      {error && <p className="error" role="alert">{error}</p>}
      {state === "heard" && two && <><ol className="pick two">{two.map(i => <li key={i} value={i + 1}><button onClick={() => onAnswer({ kind: "step", step: i })}>{steps[i].text}</button></li>)}</ol><div className="row"><button className="plain" onClick={() => { setState("choose"); setFound(null); }}>Neither, ask again</button></div></>}
      {state === "heard" && found?.kind !== "unknown" && !two && <><p className="ask-where">{where}</p><div className="row"><button className="solid timed" onClick={() => onAnswer(found!)}>Show me</button><button className="plain" onClick={() => { setState("choose"); setFound(null); }}>That's not it</button></div></>}
      {state === "heard" && found?.kind === "unknown" && <><p>We read: {text}</p><p>Pick a step to see, or ask in another way.</p><ol className="pick">{steps.map((s, i) => <li key={i}><button onClick={() => onAnswer({ kind: "step", step: i })}>{s.text}</button></li>)}</ol><div className="row"><button className="solid" onClick={() => { setState("choose"); setFound(null); }}>Ask again</button><button className="plain" onClick={onClose}>Close</button></div></>}
      {state === "choose" && <>
        <div className="row">{!PREVIEW && <button className="solid" onClick={withCamera}>Sign with my camera</button>}<button className="plain" onClick={onClose}>Close</button></div>
        {asks && <div className="samples"><p>{PREVIEW ? "Let our sample signer ask. This preview shows what IRIS 5 read in a live test. The full version reads you live." : "Don't sign? Let our sample signer ask. IRIS 5 reads it live."}</p>{asks.map(([n, t, r]) => <button key={n} onClick={() => withSample(n, r)}>{t}</button>)}</div>}
        <form onSubmit={e => { e.preventDefault(); if (typed.trim()) understand(typed.trim()); }}><label htmlFor="typed">Or type it</label><div className="row"><input id="typed" maxLength={200} value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" /><button className="plain">Ask</button></div></form>
      </>}
    </div>
  </section>;
}
