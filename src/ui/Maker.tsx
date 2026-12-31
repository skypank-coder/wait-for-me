import { useRef, useState } from "react";
import type { Lesson, Step } from "../core/lesson.ts";
import { lengthOf, listen, MAX_SECONDS, signBest, soundOf } from "../core/make.ts"; import { file as asset } from "../core/preview.ts"; import { cut, MAX_STEPS, split } from "../core/split.ts";

import { Clip } from "./Clip.tsx";
type Row = Step & { key: number; state?: "signing" | "checking" | "again" | "ready" | "failed"; signed?: string };
let keys = 0;
const busyRow = (r: Row) => r.state === "signing" || r.state === "checking" || r.state === "again";
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export function Maker({ lesson, onStart, onHome }: { lesson: Lesson | null; onStart(l: Lesson): Promise<void>; onHome(): void }) {
  const [url, setUrl] = useState(lesson?.video ?? ""), [title, setTitle] = useState(lesson?.title ?? ""), [rows, setRows] = useState<Row[]>(() => lesson?.steps.map(s => ({ ...s, key: keys++, state: "ready", signed: s.text })) ?? []), [busy, setBusy] = useState(""), [error, setError] = useState(""), [over, setOver] = useState(false), [note, setNote] = useState(""), [saving, setSaving] = useState(false);
  const id = useRef(lesson?.id);
  const video = useRef<HTMLVideoElement>(null), stopAt = useRef(0);
  const edit = (key: number, p: Partial<Row>) => setRows(r => r.map(x => x.key === key ? { ...x, ...p } : x));

  const open = async (file?: File) => {
    if (!file) return; setError(""); setNote(""); setRows([]); id.current = undefined;
    if (!file.type.startsWith("video/")) { setError("Choose a video file, such as MP4."); return; }
    if (file.size > 300e6) { setError("Use a video under 300 MB."); return; }
    const u = URL.createObjectURL(file); setUrl(u); setTitle(file.name.replace(/\.\w+$/, "").replace(/[_-]+/g, " "));
    try {
      setBusy("Opening your video"); const seconds = await lengthOf(u); if (seconds > MAX_SECONDS + 1) throw new Error("Use a video of up to 2 minutes."); if (seconds < 2) throw new Error("That video is too short to have steps.");
      setBusy("Listening to your video"); const wav = await soundOf(file); let steps: Step[] = [], why = "We heard no speech in this video, so you make the steps.";
      if (wav) try { steps = split(await listen(wav), seconds); } catch (e) { why = `We could not listen to this video, so you make the steps. ${(e as Error).message}`; }
      if (!steps.length) { setNote(why + " Play it, pause where a step ends, and press Cut here. Then write what the signer should say."); steps = [{ text: "", sign: "", from: 0, to: seconds }]; }
      else if (steps.length > MAX_STEPS) { setNote(`This video has more than ${MAX_STEPS} steps. We kept the first ${MAX_STEPS}.`); steps = steps.slice(0, MAX_STEPS); }
      setRows(steps.map(s => ({ ...s, key: keys++ })));
    } catch (e) { setError((e as Error).message); setUrl(""); } finally { setBusy(""); }
  };
  const trySample = async () => { try { const b = await (await fetch(asset("lessons/paper-cup/spoken.mp4"))).blob(); await open(new File([b], "Paper cup.mp4", { type: "video/mp4" })); } catch { setError("The sample did not load. Check your connection."); } };
  const signOne = async (r: Row) => {
    edit(r.key, { state: "signing", check: undefined, read: undefined, say: undefined });
    try { const c = await signBest(r.text, state => edit(r.key, { state })); edit(r.key, { state: "ready", sign: c.url, signed: r.text, say: c.say, read: c.read, check: c.check }); }
    catch (e) { edit(r.key, { state: "failed" }); setError((e as Error).message); }
  };
  const signAll = async () => { setError(""); if (rows.some(r => r.text.trim().length < 2)) { setError("One step has no words yet. Write what the signer should say, or join it with the step before."); document.getElementById("r" + rows.find(r => r.text.trim().length < 2)!.key)?.focus(); return; } const todo = rows.filter(r => r.signed !== r.text || r.state === "failed"); await Promise.all(Array.from({ length: 6 }, async () => { for (let r = todo.shift(); r; r = todo.shift()) await signOne(r); })); };
  const join = (i: number) => setRows(rs => [...rs.slice(0, i - 1), { ...rs[i - 1], text: (rs[i - 1].text + " " + rs[i].text).trim().slice(0, 200), to: rs[i].to }, ...rs.slice(i + 1)]);
  const preview = (r: Row) => { const v = video.current!; v.currentTime = r.from; stopAt.current = r.to; v.play(); };
  const cutHere = () => { const at = video.current!.currentTime, next = cut(rows, at, s => ({ ...s, sign: "", key: keys++ })); video.current!.pause(); if (next === rows) setError(rows.length >= MAX_STEPS ? `A lesson can have up to ${MAX_STEPS} steps.` : "Move the video to where the new step starts, at least a second from another cut."); else { setError(""); setRows(next); } };
  const start = async () => { setSaving(true); await onStart({ id: id.current, title: title.trim() || "My lesson", video: url, steps: rows }); };

  const working = rows.some(r => busyRow(r)), ready = rows.length > 0 && rows.every(r => r.sign && r.signed === r.text), left = rows.filter(r => !(r.sign && r.signed === r.text)).length;
  return <main className="maker">
    <header className="bar"><button className="plain" onClick={onHome}>Home</button><h1>Use your own video</h1></header>
    {!rows.length && <section className="drop" data-over={over || undefined} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); if (!busy) open(e.dataTransfer.files[0]); }}>
      {busy ? <><h2 aria-live="polite">{busy}</h2><p>We split what is said into steps. It can take half a minute.</p><progress aria-label={busy} /></> : <>
        <h2>Drop a how-to video here</h2><p>Cooking, crafts, repairs, anything with steps. Up to 2 minutes. If someone explains it aloud in English, we find the steps. If not, you mark them. Use only videos you made or may use.</p>
        <label className="solid big file">Choose a video<input type="file" accept="video/*" onChange={e => open(e.target.files?.[0])} /></label>
        <button className="plain" onClick={trySample}>Try it with our spoken paper cup video</button></>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>}
    {rows.length > 0 && <div className="bench">
      <div className="bench-video"><video ref={video} src={url} controls playsInline onTimeUpdate={e => { if (stopAt.current && e.currentTarget.currentTime >= stopAt.current) { e.currentTarget.pause(); stopAt.current = 0; } }} />
        <button className="plain" onClick={cutHere} disabled={working}>Cut here: a new step starts</button>
        <label>Lesson name<input value={title} onChange={e => setTitle(e.target.value)} maxLength={60} /></label>
        <p aria-live="polite">{working ? `Each step is signed, then read back to check it. ${rows.filter(r => r.sign && r.signed === r.text && !busyRow(r)).length} of ${rows.length} are done. This takes a minute or two.` : note || "Fix anything we misheard. Short, plain steps are signed best."}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">{ready && !working ? <button className="solid big" onClick={start} disabled={saving}>{saving ? "Saving your lesson" : "Start the lesson"}</button> : <button className="solid big" onClick={signAll} disabled={working}>{working ? "Signing your steps" : left === rows.length ? "Sign these steps" : `Sign ${left} changed ${left === 1 ? "step" : "steps"}`}</button>}<button className="plain" onClick={() => { setRows([]); setUrl(""); }} disabled={working}>Another video</button></div></div>
      <ol className="rows">{rows.map((r, i) => <li key={r.key} data-warn={(r.check?.length && r.signed === r.text) || undefined}>
        <label className="sr" htmlFor={"r" + r.key}>Step {i + 1}</label><textarea id={"r" + r.key} rows={2} maxLength={200} value={r.text} placeholder="What should the signer say?" onChange={e => edit(r.key, { text: e.target.value })} disabled={busyRow(r)} />
        <div className="row"><button onClick={() => preview(r)}>Play {time(r.from)} to {time(r.to)}</button>{i > 0 && <button onClick={() => join(i)} disabled={working}>Join with step {i}</button>}<button onClick={() => setRows(rows.filter(x => x !== r))} disabled={working || rows.length < 2}>Remove</button></div>
        <p className="state" aria-live="polite">{r.state === "signing" ? "Making the signing" : r.state === "checking" ? "Reading it back" : r.state === "again" ? "Some words got lost, so we are trying another way to sign it" : r.state === "failed" ? "Signing failed. Press sign to try again." : r.signed && r.signed !== r.text ? "Changed since it was signed" : r.check?.length ? <>Check this one. We read back: <q>{r.read}</q> Missing: {r.check.join(", ")}. The signing may be wrong. Try one short sentence, or keep it: the learner will be told to read this step.</> : r.read ? r.say ? <>Signed as <q>{r.say}</q> It reads back right.</> : "Signed, and it reads back right" : ""}</p>
        {r.sign && r.signed === r.text && <Clip still className="mini" src={r.sign} label={`Signing for step ${i + 1}.`} />}
      </li>)}</ol>
    </div>}
  </main>;
}
