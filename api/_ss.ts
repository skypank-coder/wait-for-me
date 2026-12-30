// Everything that touches the Sign-Speak key lives here, on the server.
const BASE = "https://api.sign-speak.com/v1";
const hits = new Map<string, number[]>();

export class Refuse extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }

export async function ss(path: string, body?: unknown, beta?: string) {
  const key = process.env.SIGN_SPEAK_API_KEY;
  if (!key) throw new Refuse(503, "Signing is not set up on this server.");
  const r = await fetch(BASE + path, {
    method: body ? "POST" : "GET", signal: AbortSignal.timeout(25_000),
    headers: { Authorization: `Bearer ${key}`, ...(body ? { "Content-Type": "application/json" } : {}), ...(beta ? { "Sign-Speak-Beta": beta } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) {
    console.error("sign-speak", path, r.status, (await r.text()).slice(0, 300));
    if (r.status === 402 || r.status === 429) throw new Refuse(429, "The signing service is busy or out of credit. Try again in a minute.");
    throw new Refuse(502, "The signing service could not do that. Try again.");
  }
  return r.json();
}

/** Keeps one visitor from using up the shared credit. Per server instance, so the key's own credit limit is the real ceiling. */
export function allow(req: Request, name: string, max: number, minutes = 10) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))) throw new Refuse(403, "Open this from the Wait for Me site.");
  const id = name + (req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local"), now = Date.now();
  const list = (hits.get(id) ?? []).filter(t => now - t < minutes * 60_000);
  if (list.length >= max) throw new Refuse(429, "That is a lot at once. Wait a few minutes and try again.");
  list.push(now); hits.set(id, list); if (hits.size > 5000) hits.clear();
}

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const handle = (fn: (req: Request) => Promise<Response>) => async (req: Request) => {
  try { return await fn(req); } catch (e) {
    if (e instanceof Refuse) return json({ error: e.message }, e.status);
    console.error(e); return json({ error: "Something went wrong on our side. Try again." }, 500);
  }
};
