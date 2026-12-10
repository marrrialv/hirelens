#!/usr/bin/env node
/**
 * Play rendered videos back in the browser and save a strip of frames from
 * each, to confirm the MP4 decodes and the motion lands where it should.
 *
 *   node marketing/check-video.mjs                  every video in out/videos
 *   node marketing/check-video.mjs 04-cv-points     just that one
 *
 * Writes out/videos/check/<name>.png: 8 frames spread across the video, with
 * the time of each, plus the duration and size the player reports.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { OUT, HTML_DIR, connect, disconnect, send, evaluate } from "./render.mjs";

const VOUT = path.join(OUT, process.argv.find((a) => a.startsWith("--out="))?.slice(6) ?? (process.argv.includes("--sound") ? "videos-sound" : "videos"));
const CHECK = path.join(VOUT, "check");
/* --at=5,11.5 also saves full-size frames at those seconds: <name>-at-5s.png */
const at = (process.argv.find((a) => a.startsWith("--at=")) ?? "").slice(5).split(",").filter(Boolean).map(Number);
const given = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const names = given.length ? given : fs.readdirSync(VOUT).filter((f) => f.endsWith(".mp4")).map((f) => f.replace(/\.mp4$/, ""));
fs.mkdirSync(CHECK, { recursive: true });
fs.mkdirSync(HTML_DIR, { recursive: true });

let child;
try {
  child = await connect();
  for (const name of names) {
    const src = pathToFileURL(path.join(VOUT, `${name}.mp4`)).href;
    const file = path.join(HTML_DIR, `check-${name}.html`);
    fs.writeFileSync(
      file,
      `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#E4E5EA;font:600 20px system-ui;padding:24px}
      .row{display:grid;grid-template-columns:repeat(12,216px);gap:12px}canvas{width:216px;height:384px;border-radius:10px;display:block}
      p{margin:6px 0 0;color:#444}h1{font-size:22px;margin:0 0 14px}</style>
      <h1 id="h"></h1><div class="row" id="row"></div><video id="v" src="${src}" muted playsinline preload="auto" style="display:none"></video>`,
    );
    /* One frame from every scene, just before it leaves, when everything on it
       has arrived. Without a scene list, eight frames spread evenly. */
    const sceneFile = path.join(CHECK, `${name}.scenes.json`);
    const times = fs.existsSync(sceneFile) ? JSON.parse(fs.readFileSync(sceneFile, "utf8")).map((x) => x.end - 0.25) : null;
    const cols = times ? times.length : 8, width = 48 + cols * 228;
    await send("Emulation.setDeviceMetricsOverride", { width, height: 520, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: pathToFileURL(file).href });
    await new Promise((r) => setTimeout(r, 600));
    const info = await evaluate(`(async () => {
      const v = document.getElementById("v");
      if (v.readyState < 1) await new Promise((r, j) => { v.onloadedmetadata = r; v.onerror = () => j(new Error("cannot decode: " + (v.error && v.error.message))); });
      const d = v.duration, times = ${JSON.stringify(times)}, n = times ? times.length : 8;
      for (let i = 0; i < n; i++) {
        const t = Math.min(d - 0.05, times ? times[i] : (d * (i + 0.5)) / n);
        v.currentTime = t;
        await new Promise((r) => (v.onseeked = r));
        const c = document.createElement("canvas"); c.width = 432; c.height = 768;
        c.getContext("2d").drawImage(v, 0, 0, 432, 768);
        const cell = document.createElement("div"); cell.append(c);
        const p = document.createElement("p"); p.textContent = t.toFixed(1) + "s"; cell.append(p);
        document.getElementById("row").append(cell);
      }
      const h = "${name}: " + d.toFixed(2) + "s, " + v.videoWidth + "×" + v.videoHeight;
      document.getElementById("h").textContent = h;
      // One frame at full size, to judge sharpness.
      v.currentTime = d * 0.55;
      await new Promise((r) => (v.onseeked = r));
      const big = document.createElement("canvas"); big.width = v.videoWidth; big.height = v.videoHeight;
      big.getContext("2d").drawImage(v, 0, 0);
      window.__big = big;
      return h;
    })()`);
    const shot = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width, height: 520, scale: 1 } });
    fs.writeFileSync(path.join(CHECK, `${name}.png`), Buffer.from(shot.data, "base64"));
    /* A canvas drawn from a local video can't be exported, so the full-size
       frame is put on screen alone and photographed instead. */
    await evaluate(`document.querySelectorAll("h1,.row").forEach((e) => e.remove()); document.body.style.padding = "0"; __big.style.cssText = "display:block;width:1080px;height:1920px;border-radius:0"; document.body.prepend(__big)`);
    await send("Emulation.setDeviceMetricsOverride", { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
    const full = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: 1080, height: 1920, scale: 1 } });
    fs.writeFileSync(path.join(CHECK, `${name}-frame.png`), Buffer.from(full.data, "base64"));
    for (const s of at) {
      await evaluate(`(async () => {
        const v = document.getElementById("v");
        v.currentTime = ${s};
        await new Promise((r) => (v.onseeked = r));
        __big.getContext("2d").drawImage(v, 0, 0);
      })()`);
      const shot = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: 1080, height: 1920, scale: 1 } });
      fs.writeFileSync(path.join(CHECK, `${name}-at-${s}s.png`), Buffer.from(shot.data, "base64"));
    }
    console.log("✓ " + info);
  }
} finally {
  disconnect(child);
}
