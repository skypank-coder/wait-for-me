// Renders a sample lesson video, frame by frame.  node tools/render.mjs paper|bean [--sheet]
import { chromium } from "playwright-core"; import { createServer } from "vite"; import { spawn, execFileSync } from "node:child_process"; import fs from "node:fs";
const name = process.argv[2] === "bean" ? "bean" : "paper", out = { paper: "paper-cup", bean: "bean" }[name];
const srv = await createServer({ configFile: false, root: process.cwd(), server: { port: 5199 }, logLevel: "error", optimizeDeps: { noDiscovery: true } }); await srv.listen();
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }); const p = await b.newPage({ viewport: { width: 1080, height: 1080 } });
p.on("pageerror", e => console.log("ERR", e.message)); p.on("console", m => m.type() === "error" && console.log(m.text()));
await p.goto(`http://localhost:5199/tools/${name}.html`); await p.waitForFunction("window.ready", null, { timeout: 20000 });
const steps = await p.evaluate("steps"), total = await p.evaluate("total");
const shot = t => p.evaluate(t => { draw(t); return document.querySelector("canvas").toDataURL("image/jpeg", .95).split(",")[1]; }, t);
fs.mkdirSync(`lab/out/${name}-frames`, { recursive: true });
if (process.argv.includes("--sheet")) {
  const ts = steps.flatMap(([a, z]) => [a + 1.2, a + (z - a) * .5]); let i = 0;
  for (const t of ts) fs.writeFileSync(`lab/out/${name}-frames/${String(i++).padStart(2, "0")}.jpg`, Buffer.from(await shot(t), "base64"));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `lab/out/${name}-frames/%02d.jpg`, "-vf", "scale=360:-1,tile=4x3", "-frames:v", "1", "lab/out/sheet.png"]);
} else {
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", "40", "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "19", "-preset", "slow", "-g", "20", "-movflags", "+faststart", `public/lessons/${out}/demo.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
  for (let f = 0; f < total * 40; f++) if (!ff.stdin.write(Buffer.from(await shot(f / 40), "base64"))) await new Promise(r => ff.stdin.once("drain", r));
  ff.stdin.end(); await new Promise(r => ff.on("close", r));
}
console.log(JSON.stringify(steps.map(s => s.map(x => +x.toFixed(2)))), total); await b.close(); await srv.close(); process.exit(0);
