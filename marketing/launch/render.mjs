#!/usr/bin/env node
/**
 * Render "Meet HireLens" to MP4: 1920×1080, 60 fps, H.264.
 *
 *   node marketing/launch/render.mjs                 picture only
 *   node marketing/launch/render.mjs sound.wav       with the soundtrack (see sound.py)
 *   VERTICAL=1 node marketing/launch/render.mjs sound.wav   1080×1920, for Reels and TikTok
 *   FPS=30 OUT=file.mp4 node marketing/launch/render.mjs
 *
 * film.html is a pure function of time, so nothing plays in real time: each frame is
 * set with seek(t), photographed, and piped to ffmpeg. The pictures are PNG and the colour
 * conversion is the accurate one: JPEG and the default cost 2 levels of red and blue, which
 * turned the white pages faintly green. Three browsers share the work.
 * Needs Microsoft Edge, ffmpeg and the internet (Inter comes from Google Fonts; the
 * page refuses to start without it). art/ holds the sky and wallpaper, drawn by the
 * shaders beside them.
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EDGE = process.env.EDGE_PATH ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const FPS = +(process.env.FPS ?? 60), DUR = 35.1333, VERTICAL = process.env.VERTICAL === "1", W = VERTICAL ? 1080 : 1920, H = VERTICAL ? 1920 : 1080, PORT = 9357, WORKERS = +(process.env.WORKERS ?? 3);
const OUT = process.env.OUT ?? path.join(HERE, `../out/launch/meet-hirelens${VERTICAL ? "-vertical" : ""}.mp4`);
const WAV = process.argv[2];
const PROFILE = path.join(os.tmpdir(), "hirelens-launch-profile");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* The launcher exits and leaves the real browser behind, so it is closed by its profile folder. */
const closeBrowser = () => spawnSync("powershell", ["-NoProfile", "-Command", `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*hirelens-launch-profile*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`]);

async function tab(k) {
  const port = PORT + k;
  spawn(EDGE, ["--headless=new", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--allow-file-access-from-files", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", `--user-data-dir=${PROFILE}-${k}`, `--window-size=${W},${H}`, "--force-device-scale-factor=1", `--remote-debugging-port=${port}`, "about:blank"], { stdio: "ignore" });
  let t; for (let i = 0; !t; i++) { try { t = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === "page"); } catch {} if (!t) { if (i > 320) throw new Error("Could not reach Edge. Is EDGE_PATH right?"); await sleep(250); } }
  const ws = new WebSocket(t.webSocketDebuggerUrl), pending = new Map(); let id = 0;
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data), p = pending.get(d.id); if (p) { pending.delete(d.id); d.error ? p[1](new Error(d.error.message)) : p[0](d.result); } };
  ws.onclose = () => { for (const p of pending.values()) p[1](new Error("the browser closed; run this again")); };
  const send = (method, params = {}) => new Promise((res, rej) => { pending.set(++id, [res, rej]); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: pathToFileURL(path.join(HERE, VERTICAL ? "film-vertical.html" : "film.html")).href });
  for (let i = 0; i < 100; i++) { if (await evaluate("typeof window.ready").catch(() => "") === "object") break; await sleep(150); }
  await evaluate("window.ready");
  const once = async (t) => { await evaluate(`seek(${t})`); return Buffer.from((await send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true })).data, "base64"); };
  /* A picture that never comes back is taken again rather than waited for. */
  return { shot: async (t) => { for (let n = 0; n < 4; n++) { const b = await Promise.race([once(t), sleep(8000).then(() => null)]); if (b) return b; console.log(`retry ${t.toFixed(3)}`); await send("Page.bringToFront").catch(() => {}); } throw new Error("the browser stopped answering"); } };
}

closeBrowser();
fs.mkdirSync(path.dirname(OUT), { recursive: true });
try {
  const tabs = []; for (let k = 0; k < WORKERS; k++) tabs.push(await tab(k));
  const total = Math.round(DUR * FPS);
  const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "png", "-i", "-", ...(WAV ? ["-i", WAV, "-c:a", "aac", "-b:a", "256k"] : []), "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-pix_fmt", "yuv420p", "-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", "-t", String(DUR), OUT], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((res, rej) => ff.on("close", (c) => (c ? rej(new Error("ffmpeg " + c)) : res())));
  const ready = new Map(); let next = 0, write = 0, t0 = Date.now();
  let pump = Promise.resolve();
  const flush = () => (pump = pump.then(async () => { while (ready.has(write)) { const b = ready.get(write); ready.delete(write++); if (!ff.stdin.write(b)) await new Promise((r) => ff.stdin.once("drain", r)); if (write % 200 === 0) console.log(`${write}/${total}  ${((Date.now() - t0) / 1000).toFixed(0)}s`); } }));
  await Promise.all(tabs.map(async (tb) => {
    while (next < total) {
      const i = next++;
      while (i - write > 36) await sleep(15);
      ready.set(i, await tb.shot((i + 0.5) / FPS));
      flush();
    }
  }));
  await flush();
  ff.stdin.end(); await done;
  console.log(`✓ ${OUT}`);
} finally { closeBrowser(); }
process.exit(0);
