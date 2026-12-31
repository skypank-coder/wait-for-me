import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from "react";
import { firstTurn, move, type Lesson, type Move, type Turn } from "../core/lesson.ts";
import { LookGate, type Look } from "../core/look.ts";
import { file, PREVIEW } from "../core/preview.ts";
import { BEAT, nextPace, PACES, savedPace, savePace, slower, type Pace } from "../core/pace.ts";
import type { Answer } from "../core/words.ts";
import { Ask } from "./Ask.tsx"; import { Clip } from "./Clip.tsx"; import { Field, type Tone } from "./Field.tsx";

type Stage = "setup" | "finding" | "try" | "on";
export function Player({ lesson, onExit }: { lesson: Lesson; onExit(): void }) {
  const n = lesson.steps.length;
  const [turn, go] = useReducer((t: Turn, m: Move) => move(t, m, n), firstTurn);
  const [stage, setStage] = useState<Stage>("setup"), [cam, setCam] = useState<MediaStream | null>(null), [note, setNote] = useState("");
  const [away, setAway] = useState(false), [lift, setLift] = useState(0), [asking, setAsking] = useState(false), [words, setWords] = useState(true), [stuck, setStuck] = useState(false), [paused, setPaused] = useState(false), [pace, setPaceNow] = useState<Pace>(savedPace), [shape, setShape] = useState(1), [noSign, setNoSign] = useState(false), [noShow, setNoShow] = useState(false);
  const signer = useRef<HTMLVideoElement>(null), demo = useRef<HTMLVideoElement>(null), eye = useRef<HTMLVideoElement>(null), gate = useRef(new LookGate()), watcher = useRef<{ stop(): void; recentre(): void; learn(): void } | null>(null), held = useRef(false), begun = useRef(""), glance = useRef(false);
  const now = useRef({ turn, asking, stage, paused }); now.current = { turn, asking, stage, paused };
  const step = lesson.steps[turn.step], { phase } = turn, live = stage === "on" && !asking, run = live && !away && !paused, speed = PACES[pace];
  const setPace = (p: Pace) => { setPaceNow(p); savePace(p); };

  const onLook = useCallback((l: Look, t: number) => {
    const { turn, asking, stage, paused } = now.current;
    if (paused || document.hidden) { gate.current.hold(t); return; }
    const g = gate.current.feed(l, t);
    // One practice look: it shows how this works, and tells us how far this person looks down
    if (stage === "try") { setAway(g.away); if (g.worked && !g.away) { watcher.current?.learn(); setNote(""); setStage("on"); } return; }
    if (stage !== "on" || asking) return;
    setAway(g.away);
    if (turn.phase === "yours") { setLift(g.progress); if (g.progress >= 1) { g.arm(t); go({ do: "next" }); } }
  }, []);

  const begin = async (camera: boolean) => {
    setNote("");
    if (!camera) { setStage("on"); return; }
    setStage("finding");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" } });
      setCam(s); const v = eye.current!; v.srcObject = s; await v.play();
      if (PREVIEW) return;
      const { watchEyes } = await import("../core/eyes.ts");
      const slow = setTimeout(() => setNote("We can't see your face yet. Turn toward the camera and add some light."), 6000);
      const w = await watchEyes(v, onLook, () => { clearTimeout(slow); if (now.current.stage !== "finding") return; setNote(""); gate.current.arm(performance.now()); setStage("try"); }); if (!here.current) { w.stop(); return; } watcher.current = w;
      // The camera can be unplugged, or taken by another app
      s.getVideoTracks()[0].onended = () => { watcher.current?.stop(); watcher.current = null; held.current = false; setCam(null); setAway(false); };

    } catch (e) {
      const denied = (e as Error).name === "NotAllowedError"; setStage("setup");
      setNote(denied ? "The camera is blocked. Allow it in your browser, or go without it." : "The camera did not start. You can go without it.");
    }
  };
  const here = useRef(true); useEffect(() => { here.current = true; return () => { here.current = false; watcher.current?.stop(); }; }, []);
  useEffect(() => () => cam?.getTracks().forEach(t => t.stop()), [cam]);

  // Without a camera, holding the down arrow stands in for looking down.
  useEffect(() => {
    if (cam || stage !== "on") return;
    const t = setInterval(() => onLook(held.current ? "hands" : "screen", performance.now()), 40); return () => clearInterval(t);
  }, [cam, stage, onLook]);

  useEffect(() => { if (stage !== "try") return; const t = setTimeout(() => setNote("We can't tell yet. Bend your head toward your hands a little more, or skip this."), 9000); return () => clearTimeout(t); }, [stage]);
  // Your hands are busy, so the screen must not go to sleep. And a lesson must not run on in a hidden tab.
  useEffect(() => {
    if (stage !== "on") return; let lock: WakeLockSentinel | null = null, over = false;
    const awake = () => navigator.wakeLock?.request("screen").then(l => { if (over) l.release(); else lock = l; }).catch(() => {});
    const seen = () => { if (document.hidden) { if (now.current.turn.phase !== "done") setPaused(true); } else awake(); };
    awake(); document.addEventListener("visibilitychange", seen); return () => { over = true; lock?.release().catch(() => {}); document.removeEventListener("visibilitychange", seen); };
  }, [stage]);

  useEffect(() => { gate.current.arm(performance.now()); setLift(0); }, [turn.take, phase, asking]);

  const play = (v: HTMLVideoElement | null) => v?.play().then(() => setStuck(false)).catch(e => { if (e.name === "NotAllowedError") setStuck(true); });
  useEffect(() => setPaused(false), [turn.take, phase, asking]);
  useEffect(() => { if (paused) setAway(false); }, [paused]);
  // A new speed applies at once, without starting the clip again
  useEffect(() => { if (signer.current) signer.current.playbackRate = speed.sign; if (demo.current) demo.current.playbackRate = speed.show; }, [speed, phase, turn.step]);
  // The signer's turn: a still moment, the signing, and another still moment before it leaves
  useEffect(() => {
    const v = signer.current; if (!v || phase !== "sign") return;
    const key = `${turn.take}`; if (!live || away) begun.current = "";
    if (!run) { v.pause(); return; }
    if (begun.current !== key || v.ended) { v.currentTime = 0; begun.current = key; }
    let out: ReturnType<typeof setTimeout>; const ended = () => { out = setTimeout(() => go({ do: "signed" }), BEAT.after); };
    v.addEventListener("ended", ended); const start = setTimeout(() => play(v), v.currentTime ? 0 : BEAT.before);
    return () => { clearTimeout(start); clearTimeout(out); v.removeEventListener("ended", ended); };
  }, [phase, turn.take, live, away, run]);
  // The action's turn
  useEffect(() => {
    const v = demo.current; if (!v || phase !== "show") return;
    if (!run) { v.pause(); return; }
    const back = v.currentTime > step.from + 1.5 && v.currentTime < step.to; v.currentTime = back ? v.currentTime - 1.5 : step.from;
    const start = setTimeout(() => play(v), back ? 200 : BEAT.before);
    const t = setInterval(() => { if (!v.seeking && (v.currentTime >= step.to - .04 || v.ended)) { v.pause(); go({ do: "shown" }); } }, 40);
    return () => { clearTimeout(start); clearInterval(t); };
  }, [phase, turn.take, run]);
  // Your turn: the action repeats, with a rest between, so you can copy it. It holds still while you look down.
  useEffect(() => {
    const v = demo.current; if (!v || phase !== "yours" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!run) { v.pause(); if (away) glance.current = true; return; }
    let rest: ReturnType<typeof setTimeout> | undefined; const again = (wait: number = BEAT.repeat) => { rest = setTimeout(() => { v.currentTime = step.from; rest = setTimeout(() => { rest = undefined; play(v); }, wait ? BEAT.before : 250); }, wait); };
    // Looking up to check? Show it from the start straight away.
    again(glance.current ? 0 : undefined); glance.current = false; const t = setInterval(() => { if (!rest && !v.seeking && (v.currentTime >= step.to - .04 || v.ended)) { v.pause(); again(); } }, 40);
    return () => { clearTimeout(rest); clearInterval(t); v.pause(); };
  }, [phase, turn.take, run]);
  // Line the video up early, so the action starts at once
  useEffect(() => { const v = demo.current; if (v && phase === "sign") { v.pause(); v.currentTime = step.from; } }, [phase, turn.take]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (now.current.stage !== "on" || now.current.asking || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input,textarea")) return;
      const onButton = (e.target as HTMLElement).closest("button,a");
      if (e.key === "ArrowDown") { held.current = true; e.preventDefault(); }
      else if (e.repeat) return;
      else if (e.key === " " && !onButton) { e.preventDefault(); if (now.current.turn.phase !== "done") setPaused(p => !p); }
      else if (e.key === "ArrowRight") skip(); else if (e.key === "ArrowLeft") go({ do: "back" });
      else if (e.key.toLowerCase() === "r") go({ do: "again" }); else if (e.key.toLowerCase() === "q") setAsking(true);
    };
    const up = (e: KeyboardEvent) => { if (e.key === "ArrowDown") held.current = false; }, off = () => { held.current = false; };
    addEventListener("keydown", down); addEventListener("keyup", up); addEventListener("blur", off);
    return () => { removeEventListener("keydown", down); removeEventListener("keyup", up); removeEventListener("blur", off); };
  }, []);
  const skip = () => { const p = now.current.turn.phase; go({ do: p === "sign" ? "signed" : p === "show" ? "shown" : "next" }); };

  const take = (a: Answer) => { setAsking(false); if (a.kind === "step") go({ do: "goto", step: a.step }); else if (a.kind === "slow") { setPace(slower(pace)); go({ do: "again" }); } else if (a.kind !== "unknown") go({ do: a.kind }); };
  const lost = step.check?.length ? step.check : null;
  const tone: Tone = stage === "try" && away ? "yours" : stage !== "on" ? "sign" : asking ? "ask" : phase;
  const status = useMemo(() => asking ? "" : phase === "sign" ? `Step ${turn.step + 1} of ${n}. ${step.text}` : phase === "show" ? "Now watch it done." : phase === "yours" ? "Your turn." : "Finished.", [phase, turn.take, asking]);

  return <main className="player" data-phase={tone} data-away={(live && away) || undefined}>
    <Field tone={tone} next={turn.step + 1 < n ? "sign" : "done"} lift={lift} />
    <video ref={eye} muted playsInline className="eye" aria-hidden="true" tabIndex={-1} />
    <header className="bar">
      <button className="plain" onClick={onExit}>Leave</button>
      <h1>{lesson.title}</h1>
      {stage === "on" && cam && <button className="plain look" onClick={() => watcher.current?.recentre()} title="Look at the screen and press to set it again"><i data-down={away || undefined} />{away ? "Eyes on your hands" : "Eyes on the screen"}</button>}
    </header>

    {stage !== "on" && <section className="setup">
      <div className="setup-copy">
        <h2 aria-live="polite">{stage === "finding" ? "Look at the screen" : stage === "try" ? away ? "It sees you. Now look up." : "Look down at your hands" : lesson.sample ? lesson.sample.need : "Get your things ready."}</h2>
        {stage === "setup" ? <>
          <p>{PREVIEW ? "In the full version your camera sees when you look down at your hands. This preview runs without a camera, so hold a button instead." : "With your camera on, the video knows when you look down at your hands, and waits. Your face is checked on this device and never recorded."}</p>
          <div className="row">{PREVIEW ? <button className="solid" onClick={() => begin(false)}>Start</button> : <><button className="solid" onClick={() => begin(true)}>Use my camera</button><button className="plain" onClick={() => begin(false)}>Go without it</button></>}</div>
        </> : stage === "try" ? <><p>{away ? "Yellow means it is waiting for you." : "Try it once. The screen turns yellow when it sees you look down."}</p><div className="row"><button className="plain" onClick={() => { setNote(""); setAway(false); setStage("on"); }}>Skip this</button></div></> : <p>Finding your eyes. This takes a few seconds the first time.</p>}
        {note && <p className="error" role="alert">{note}</p>}
      </div>
      {stage === "try" ? !away && <Clip loop src={file("signs/look.mp4")} className="signer" label="Signer: Look down at your hands." /> : lesson.sample && <Clip loop src={file(lesson.sample.needSign)} className="signer" label={"Signer: " + lesson.sample.need} />}
    </section>}

    <section className="stage" hidden={stage !== "on" || asking} aria-label="Lesson">
      <video ref={signer} key={"s" + turn.step} src={step.sign} onError={() => setNoSign(true)} onLoadStart={() => setNoSign(false)} className="signer" muted playsInline preload="auto" hidden={phase !== "sign"} aria-label={"Signer: " + step.text} />
      <div className="paper" style={{ "--ar": shape } as CSSProperties} hidden={phase !== "show" && phase !== "yours"}><video ref={demo} onError={() => setNoShow(true)} onLoadStart={() => setNoShow(false)} onLoadedMetadata={e => { const v = e.currentTarget; if (v.videoWidth) setShape(v.videoWidth / v.videoHeight); }} src={lesson.video} muted playsInline preload="auto" aria-label={"Video: " + step.text} /></div>
      {(phase === "sign" || phase === "show") && (words || lost) && <p className="caption">{step.text}{lost && phase === "sign" && <small>Read this step. The signing may have lost: {lost.join(", ")}.</small>}</p>}
      {phase === "yours" && <div className="mine">
        <h2>Your turn</h2><p className="do">{step.text}</p>
        <p className="how">{cam ? "Take your time. Look down and it waits. Keep looking up until the corner folds over, and the next step starts." : `Copy it as many times as you like, then press Done. Or hold the other button${matchMedia("(pointer: coarse)").matches ? "" : " or the down arrow"} while you look at your hands, and let go when you look up.`}</p>
        <div className="row"><button className="solid" onClick={() => go({ do: "next" })}>{turn.step + 1 < n ? "Done, next step" : "Done, finish"}</button>
          {!cam && <button className="plain hold" onPointerDown={() => { held.current = true; }} onPointerUp={() => { held.current = false; }} onPointerLeave={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }} onContextMenu={e => e.preventDefault()}>Hold: I'm looking down</button>}</div>
      </div>}
      {phase === "done" && <div className="finish">{lesson.sample ? <Clip src={file(lesson.sample.madeSign)} className="on-blue" label={"Signer: " + lesson.sample.madeSigned} /> : null}<div><h2>{lesson.sample ? lesson.sample.made : "You did it"}</h2><div className="row"><button className="solid" onClick={() => go({ do: "goto", step: 0 })}>Start again</button><button className="plain" onClick={onExit}>More lessons</button></div></div></div>}
      {live && away && (phase === "sign" || phase === "show") && <p className="waiting">Waiting for you</p>}
      {paused && !away && <p className="waiting">Paused</p>}
      {(phase === "sign" ? noSign : phase !== "done" && noShow) && <div className="missing" role="alert"><p>{phase === "sign" ? "The signing for this step did not load. You can read the step, or try again." : "The video did not load. Check your connection."}</p><div className="row"><button className="solid" onClick={() => { if (noSign) signer.current?.load(); if (noShow) demo.current?.load(); go({ do: "again" }); }}>Try again</button>{phase === "sign" && <button className="plain" onClick={() => go({ do: "signed" })}>Go on without it</button>}</div></div>}
      {stuck && <button className="solid unstick" onClick={() => play(phase === "sign" ? signer.current : demo.current)}>Play</button>}
    </section>

    {asking && <Ask steps={lesson.steps} current={turn.step} camera={cam} asks={lesson.sample?.asks} onAnswer={take} onClose={() => setAsking(false)} />}

    {stage === "on" && !asking && <footer className="controls">
      <nav aria-label="Steps"><p className="count">{phase === "done" ? "Finished" : `Step ${turn.step + 1} of ${n}`}</p><ol className="rail">{lesson.steps.map((s, i) => <li key={i}><button onClick={() => go({ do: "goto", step: i })} aria-label={`Step ${i + 1}: ${s.text}`} aria-current={i === turn.step && phase !== "done" ? "step" : undefined} data-past={i < turn.step || phase === "done" || undefined}><i /></button></li>)}</ol></nav>
      <div className="row">
        <button className="plain" onClick={() => setPaused(!paused)} disabled={phase === "done"}>{paused ? "Play" : "Pause"}</button><button className="plain" onClick={() => go({ do: "again" })}>See it again</button><button className="plain pace" onClick={() => setPace(nextPace(pace))} aria-label={`Speed: ${speed.name}. Press to change.`}>Speed: {speed.name}</button>
        <button className="plain words" aria-pressed={words} onClick={() => setWords(!words)}>Captions</button>
        <button className="ask-button" onClick={() => setAsking(true)}>Ask in ASL</button>
      </div>
    </footer>}
    <p className="sr" role="status">{status}</p>
  </main>;
}
