import { lazy, Suspense, useEffect, useState } from "react";
import { bean, cup } from "../core/samples.ts"; import { forget, keep, list, pack, take, unpack, type Saved } from "../core/store.ts"; import type { Lesson } from "../core/lesson.ts";
import { file, PREVIEW } from "../core/preview.ts";
import { Clip } from "./Clip.tsx"; import { Player } from "./Player.tsx";
const Maker = lazy(() => import("./Maker.tsx").then(m => ({ default: m.Maker })));

export function App() {
  const [route, setRoute] = useState(location.hash), [own, setOwn] = useState<Lesson | null>(null);
  useEffect(() => { const f = () => { setRoute(location.hash); scrollTo(0, 0); }; addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const go = (h: string) => { location.hash = h; };
  // Reopen a kept lesson after a reload, or from its link on the home page.
  const wanted = route.match(/^#own\/([\w-]+)$/)?.[1];
  useEffect(() => { if (wanted && own?.id !== wanted) take(wanted).then(l => l ? setOwn(l) : go("")).catch(() => go("")); }, [wanted, own]);
  if (route === "#cup") return <Player lesson={cup} onExit={() => go("")} />;
  if (route === "#bean") return <Player lesson={bean} onExit={() => go("")} />;
  if (wanted) return own?.id === wanted ? <Player key={wanted} lesson={own} onExit={() => go("")} /> : <p className="loading">Opening your lesson</p>;
  if (!PREVIEW && (route === "#make" || route === "#edit")) return <Suspense fallback={<p className="loading">Opening</p>}><Maker key={route} lesson={route === "#edit" ? own : null} onHome={() => go("")} onStart={async l => { let id = l.id ?? crypto.randomUUID(); try { id = await keep({ ...l, id }); } catch { /* storage is full or off: it still plays until the page closes */ } setOwn({ ...l, id }); go("own/" + id); }} /></Suspense>;
  return <Home onOpen={id => go("own/" + id)} onEdit={async id => { const l = await take(id); if (l) { setOwn(l); go("edit"); } }} />;
}

function Home({ onEdit, onOpen }: { onEdit(id: string): void; onOpen(id: string): void }) {
  const [mine, setMine] = useState<Saved[]>([]), [sure, setSure] = useState(""), [error, setError] = useState("");
  const send = async (id: string) => { const f = await pack(id); if (!f) return; const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000); };
  const receive = async (f?: File) => { if (!f) return; setError(""); try { onOpen(await unpack(f)); } catch (e) { setError((e as Error).name === "QuotaExceededError" ? "This browser has no room left. Delete a lesson and try again." : (e as Error).message || "This browser could not keep the lesson."); } };
  useEffect(() => { if (!PREVIEW) list().then(setMine).catch(() => {}); }, []);
  return <main className="home">
    <section className="hero">
      <div className="hero-copy">
        <p className="name">Wait for Me</p>
        <h1>How-to videos in ASL that wait for your hands</h1>
        <p className="lede">You can't watch a signer and your own hands at once. So the video takes turns with you. Look down and it waits. Look up and it goes on.</p>
        <div className="row"><a className="solid big" href="#cup">Make a paper cup</a><a className="solid big" href="#bean">Plant a bean</a>{!PREVIEW && <a className="plain big" href="#make">Use your own video</a>}</div>
        {PREVIEW && <p className="preview-note">This is a preview for feedback. The camera, live signing and adding your own video work only in the full version.</p>}
      </div>
      <Clip loop src={file("signs/welcome.mp4")} className="signer" label="Signer: This video will wait for you. Watch me explain one step, then watch the video, then it is your turn." />
    </section>
    {mine.length > 0 && <section className="mine-list"><h2>Your lessons</h2><p>Kept in this browser only. To give one to somebody, save it as a file and send it.</p><ul>{mine.map(l => <li key={l.id}><a href={"#own/" + l.id}>{l.title}</a><span>{l.steps} {l.steps === 1 ? "step" : "steps"}</span><button onClick={() => send(l.id)}>Save as a file</button><button onClick={() => onEdit(l.id)}>Change it</button><button onClick={() => { if (sure !== l.id) { setSure(l.id); return; } forget(l.id).then(() => setMine(m => m.filter(x => x.id !== l.id))); }}>{sure === l.id ? "Press again to delete" : "Delete"}</button></li>)}</ul></section>}
    <section className="turns" aria-label="How it takes turns">
      <div data-tone="sign"><h2>Blue: watch the signer</h2><p>One step, in ASL. Nothing else on the screen moves.</p></div>
      <div data-tone="show"><h2>Dark: see it done</h2><p>The signer leaves, and the video shows only that step.</p></div>
      <div data-tone="yours"><h2>Yellow: your hands</h2><p>The whole screen turns yellow, so you can tell without looking at it. It waits as long as you need.</p></div>
    </section>
    <section className="more">
      <div><h2>Stuck? Ask in ASL</h2><p>Sign your question. IRIS 5 reads it, and the video goes to the moment that answers it. If the answer isn't in the video, it says so.</p></div>
      <div><h2>Every step is read back</h2><p>When you add your own video, IRIS 5 reads what the signer signed. If a word like "left" or "two" got lost, the app tries another way to sign it. If it is still lost, you see it, and so does the learner.</p></div>
      <div><h2>What leaves your device</h2><p>Your face is checked on your device and never recorded. Signing goes to Sign-Speak only while you ask a question, and Sign-Speak may use it to improve its AI. From your own video, only the sound and the words of your steps are sent.</p></div>
      <div><h2>Know its limits</h2><p>The signer is a computer-made avatar, and both signing and reading can be wrong. Use this for crafts, cooking and repairs. Don't use it for medical, legal or dangerous work.</p></div>
    </section>
    {!PREVIEW && <section className="receive"><p>Did someone send you a lesson file?</p><label className="plain file">Open a lesson<input type="file" accept=".waitforme,application/octet-stream" onChange={e => { receive(e.target.files?.[0]); e.target.value = ""; }} /></label>{error && <p className="error" role="alert">{error}</p>}</section>}
    <footer className="foot"><p>Signing by <a href="https://www.sign-speak.com">Sign-Speak</a>. The paper cup and bean videos are animations we made. By using signing you accept Sign-Speak's <a href="https://www.sign-speak.com/legal/customer">terms</a> and <a href="https://www.sign-speak.com/legal/privacy">privacy policy</a>.</p></footer>
  </main>;
}
