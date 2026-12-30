import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs"; import path from "node:path";

// Runs the /api functions locally the way Vercel runs them.
const api = (): Plugin => ({
  name: "local-api",
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const m = req.url?.match(/^\/api\/(\w+)/); if (!m) return next();
      try {
        const mod = await server.ssrLoadModule(`/api/${m[1]}.ts`), chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const r: Response = await mod[req.method!](new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers as Record<string, string>, body: chunks.length ? Buffer.concat(chunks) : undefined }));
        res.statusCode = r.status; r.headers.forEach((v, k) => res.setHeader(k, v)); res.end(Buffer.from(await r.arrayBuffer()));
      } catch (e) { console.error(e); res.statusCode = 500; res.end("{}"); }
    });
  },
});
// MediaPipe's runtime ships in its npm package; serve it ourselves.
const wasm = (): Plugin => ({ name: "mediapipe-wasm", buildStart() { const from = "node_modules/@mediapipe/tasks-vision/wasm", to = "public/mediapipe"; fs.mkdirSync(to, { recursive: true }); for (const f of fs.readdirSync(from)) if (/^vision_wasm_internal\./.test(f)) fs.copyFileSync(path.join(from, f), path.join(to, f)); } });

export default defineConfig(({ mode }) => { Object.assign(process.env, loadEnv(mode, ".", "SIGN_SPEAK")); return { base: mode === "artifact" ? "./" : "/", plugins: [react(), wasm(), api()], server: { port: 5180, strictPort: true, watch: { ignored: ["**/lab/**"] } } }; });
