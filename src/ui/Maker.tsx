import { useRef, useState } from "react";
import type { Lesson, Step } from "../core/lesson.ts";
import { listen, readBack, signStep, soundOf } from "../core/make.ts"; import { file as asset } from "../core/preview.ts"; import { split } from "../core/split.ts"; import { lostWords } from "../core/words.ts";

type Row = Step & { key: number; clip?: string; state?: "signing" | "checking" | "ready" | "failed"; read?: string; signed?: string };
let keys = 0;
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export function Maker({ lesson, onStart, onHome }: { lesson: Lesson | null; onStart(l: Lesson): void; onHome(): void }) {
  const [url, setUrl] = useState(lesson?.video ?? ""), [title, setTitle] = useState(lesson?.title ?? ""), [rows, setRows] = useState<Row[]>(() => lesson?.steps.map(s => ({ ...s, key: keys++, state: "ready", signed: s.text })) ?? []), [busy, setBusy] = useState(""), [error, setError] = useState(""), [over, setOver] = useState(false);
  const video = useRef<HTMLVideoElement>(null), stopAt = useRef(0);
  const edit = (key: number, p: Partial<Row>) => setRows(r => r.map(x => x.key === key ? { ...x, ...p } : x));

  const open = async (file?: File) => {
    if (!file) return; setError(""); setRows([]);
    if (!file.type.startsWith("video/")) { setError("Choose a video file, such as MP4."); return; }
    if (file.size > 300e6) { setError("Use a video under 300 MB."); return; }
    const u = URL.createObjectURL(file); setUrl(u); setTitle(file.name.replace(/\.\w+$/, "").replace(/[_-]+/g, " "));
    try {
      setBusy("Listening to your video"); const wav = await soundOf(file), heard = await listen(wav), seconds = (wav.size - 44) / 32000, steps = split(heard, seconds);
      if (!steps.length) throw new Error("We heard no steps. Use a video where someone says what they are doing.");
      setRows(steps.slice(0, 14).map(s => ({ ...s, key: keys++ })));
    } catch (e) { setError((e as Error).message); setUrl(""); } finally { setBusy(""); }
  };
  const trySample = async () => { try { const b = await (await fetch(asset("lessons/paper-cup/spoken.mp4"))).blob(); await open(new File([b], "Paper cup.mp4", { type: "video/mp4" })); } catch { setError("The sample did not load. Check your connection."); } };
  const signOne = async (r: Row) => {
    edit(r.key, { state: "signing", check: undefined });
    try { const c = await signStep(r.text); edit(r.key, { sign: c.url, clip: c.id, signed: r.text, state: "checking" }); const read = await readBack(c.id).catch(() => null); edit(r.key, { state: "ready", read: read ?? undefined, check: read === null ? undefined : lostWords(r.text, read) }); }
    catch (e) { edit(r.key, { state: "failed" }); setError((e as Error).message); }
  };
  const signAll = async () => { setError(""); const todo = rows.filter(r => r.signed !== r.text || r.state === "failed"); await Promise.all(Array.from({ length: 3 }, async () => { for (let r = todo.shift(); r; r = todo.shift()) await signOne(r); })); };
  const join = (i: number) => setRows(rs => [...rs.slice(0, i - 1), { ...rs[i - 1], text: rs[i - 1].text + " " + rs[i].text, to: rs[i].to }, ...rs.slice(i + 1)]);
  const preview = (r: Row) => { const v = video.current!; v.currentTime = r.from; stopAt.current = r.to; v.play(); };

  const working = rows.some(r => r.state === "signing" || r.state === "checking"), ready = rows.length > 0 && rows.every(r => r.sign && r.signed === r.text), left = rows.filter(r => !(r.sign && r.signed === r.text)).length;
  return <main className="maker">
    <header className="bar"><button className="plain" onClick={onHome}>Home</button><h1>Use your own video</h1></header>
    {!rows.length && <section className="drop" data-over={over || undefined} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); if (!busy) open(e.dataTransfer.files[0]); }}>
      {busy ? <><h2 aria-live="polite">{busy}</h2><p>We split what is said into steps. It can take half a minute.</p><progress aria-label={busy} /></> : <>
        <h2>Drop a how-to video here</h2><p>Up to 2 minutes, in English, with someone saying each step aloud. Use only videos you made or may use.</p>
        <label className="solid big file">Choose a video<input type="file" accept="video/*" onChange={e => open(e.target.files?.[0])} /></label>
        <button className="plain" onClick={trySample}>Try it with our spoken paper cup video</button></>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>}
    {rows.length > 0 && <div className="bench">
      <div className="bench-video"><video ref={video} src={url} controls playsInline onTimeUpdate={e => { if (stopAt.current && e.currentTarget.currentTime >= stopAt.current) { e.currentTarget.pause(); stopAt.current = 0; } }} />
        <label>Lesson name<input value={title} onChange={e => setTitle(e.target.value)} maxLength={60} /></label>
        <p>Fix anything we misheard. Short, plain steps are signed best.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">{ready && !working ? <button className="solid big" onClick={() => onStart({ title: title || "My lesson", video: url, steps: rows })}>Start the lesson</button> : <button className="solid big" onClick={signAll} disabled={working}>{working ? "Signing your steps" : left === rows.length ? "Sign these steps" : `Sign ${left} changed ${left === 1 ? "step" : "steps"}`}</button>}<button className="plain" onClick={() => { setRows([]); setUrl(""); }} disabled={working}>Another video</button></div></div>
      <ol className="rows">{rows.map((r, i) => <li key={r.key} data-warn={(r.check?.length && r.signed === r.text) || undefined}>
        <label className="sr" htmlFor={"r" + r.key}>Step {i + 1}</label><textarea id={"r" + r.key} rows={2} maxLength={200} value={r.text} onChange={e => edit(r.key, { text: e.target.value })} disabled={r.state === "signing" || r.state === "checking"} />
        <div className="row"><button onClick={() => preview(r)}>Play {time(r.from)} to {time(r.to)}</button>{i > 0 && <button onClick={() => join(i)} disabled={working}>Join with step {i}</button>}<button onClick={() => setRows(rows.filter(x => x !== r))} disabled={working || rows.length < 2}>Remove</button></div>
        <p className="state" aria-live="polite">{r.state === "signing" ? "Making the signing" : r.state === "checking" ? "Reading it back" : r.state === "failed" ? "Signing failed. Press sign to try again." : r.signed && r.signed !== r.text ? "Changed since it was signed" : r.check?.length ? <>Check this one. We read back: <q>{r.read}</q> Missing: {r.check.join(", ")}. Try simpler words.</> : r.read ? "Signed, and it reads back right" : ""}</p>
        {r.sign && r.signed === r.text && <video className="mini" src={r.sign} controls muted playsInline preload="metadata" aria-label={"Signing for step " + (i + 1)} />}
      </li>)}</ol>
    </div>}
  </main>;
}
