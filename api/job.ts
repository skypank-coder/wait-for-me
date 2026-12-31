import { allow, handle, json, Refuse, ss } from "./_ss.js";
const PATH = { sign: "/sign/generations", read: "/sign/translations", listen: "/audio/transcriptions" } as const;
const kindOf = (u: URL) => { const k = u.searchParams.get("kind") as keyof typeof PATH; if (!(k in PATH)) throw new Refuse(400, "Unknown job."); return k; };

export const POST = handle(async req => {
  const kind = kindOf(new URL(req.url));
  if (kind === "listen") {
    allow(req, kind, 6);
    const wav = Buffer.from(await req.arrayBuffer());
    if (wav.length < 1000 || wav.length > 4_200_000 || wav.toString("latin1", 0, 4) !== "RIFF") throw new Refuse(400, "Use a video of up to 2 minutes, with someone speaking.");
    const j = await ss(PATH.listen, { model: "asr.1", language: "en", input: { data: wav.toString("base64"), mime_type: "audio/wav" } });
    return json({ id: j.id });
  }
  const body = await req.json().catch(() => ({})) as { text?: unknown; clip?: unknown; second?: unknown };
  if (kind === "sign") {
    allow(req, kind, 60);
    const text = String(body.text ?? "").trim().slice(0, 200);
    if (text.length < 2) throw new Refuse(400, "Write what the signer should say.");
    const j = await ss(PATH.sign, { model: "slg.3.md", input: { text }, avatar: "v2-subject-2", background: "solid", background_color: "#2337C6" });
    return json({ id: j.id });
  }
  allow(req, kind, 100);
  const clip = String(body.clip ?? "");
  if (!/^[\w-]{4,80}$/.test(clip)) throw new Refuse(400, "Unknown clip.");
  const made = await ss(`${PATH.sign}/${clip}`);
  if (!made.output?.url) throw new Refuse(409, "That clip is not ready yet.");
  const j = await ss(PATH.read, { model: body.second ? "iris.5.gaze" : "iris.5.view", input: { url: made.output.url } });
  return json({ id: j.id });
});

export const GET = handle(async req => {
  const u = new URL(req.url), id = u.searchParams.get("id") ?? "";
  if (!/^[\w-]{4,80}$/.test(id)) throw new Refuse(400, "Unknown job.");
  if (u.searchParams.get("kind") === "clip") {
    const { output } = await ss(`${PATH.sign}/${id}`); if (!output?.url) throw new Refuse(409, "That clip is not ready yet.");
    const r = await fetch(output.url, { signal: AbortSignal.timeout(25_000) }); if (!r.ok) throw new Refuse(502, "The signed clip did not load. Try again.");
    return new Response(await r.arrayBuffer(), { headers: { "Content-Type": "video/mp4", "Cache-Control": "no-store" } });
  }
  const kind = kindOf(u);
  const j = await ss(`${PATH[kind]}/${id}`);
  return json({ status: j.status, text: j.text ?? null, url: j.output?.url ?? null, segments: kind === "listen" ? j.segments : undefined });
});
