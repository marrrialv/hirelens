#!/usr/bin/env node
/**
 * Re-shoot the landing page's product screenshots.
 *
 *   npm run dev            (in another terminal, on :3010, with the demo account)
 *   npm run screens
 *
 * Signs in to the demo account in headless Edge and captures the dashboard,
 * an analysis, its requirement ledger, the board, the interview page, the
 * inbox and a phone view into public/screens/ at 2x. The landing page imports
 * those files statically, so they should be refreshed whenever the product's
 * chrome changes — a screenshot of an old UI is the one kind of untruth the
 * page can drift into on its own.
 *
 * Windows path to Edge is the default; set EDGE_PATH to override.
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/*
 * Close the browser and every process it started.
 *
 * `edge.kill()` ends only the process we spawned, and on Windows that one
 * is a launcher: it starts the real browser and exits, so the browser, its
 * renderers, GPU, network and crash-handler processes are not even in its
 * tree. Run after run they piled up — 249 of them once held the machine at
 * 97% CPU and made the dev server take a minute and a half per page.
 *
 * Every one of those processes carries the profile folder on its command
 * line, so they are found by that and closed together.
 */
const closeBrowser = (child, profile) => {
  if (process.platform !== "win32") {
    child?.kill();
    return;
  }
  const filter = "Name='msedge.exe' OR Name='chrome.exe'";
  spawnSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      `Get-CimInstance Win32_Process -Filter "${filter}" | Where-Object { $_.CommandLine -like '*${profile}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`,
    ],
    { stdio: "ignore" },
  );
};

const EDGE = process.env.EDGE_PATH ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "screens");
const PROFILE = path.join(os.tmpdir(), "hirelens-screens-profile");
fs.mkdirSync(OUT, { recursive: true });
const BASE = "http://localhost:3010";
const PORT = 9338;
/*
 * Two browsers, not one with emulated metrics.
 *
 * Headless Chromium lays out `position: fixed` against the real window
 * height, whatever `Emulation.setDeviceMetricsOverride` says — so a phone
 * emulated inside a 900px-tall window puts the bottom tab bar 56px below
 * the 844px capture. The phone screens come from a browser that is
 * actually 390×844, launched after the desktop one closes. It gets its
 * own profile — a profile remembers its last window size and ignores
 * `--window-size` — and the session cookie is copied across over the
 * protocol.
 */
const launch = (w, h, profile = PROFILE) => spawn(EDGE, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", `--user-data-dir=${profile}`, `--window-size=${w},${h}`, "--force-device-scale-factor=2", `--remote-debugging-port=${PORT}`, "about:blank"], { stdio: "ignore" });
let edge = launch(1440, 900);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let id = 0; const pending = new Map(); let ws;
const send = (method, params = {}) => { const me = ++id; ws.send(JSON.stringify({ id: me, method, params })); return new Promise((r) => pending.set(me, r)); };
async function evaluate(expression) { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result?.result?.value; }
async function waitFor(expr, ms = 90000) { const t = Date.now(); while (Date.now() - t < ms) { try { if (await evaluate(expr)) return; } catch {} await sleep(250); } throw new Error("timeout: " + expr.slice(0, 80)); }
async function goto(url) { await send("Page.navigate", { url }); await sleep(1000); await waitFor("document.readyState === 'complete'"); await sleep(1200); }
/*
 * Wait until the screen has finished arriving: the element exists, it is
 * fully opaque, the reveal system has let go of the page, and no timed
 * entrance animation is still running. The analysis workspace is in the DOM
 * well before it shows: <html data-reveal-armed> holds its revealable parts
 * hidden for up to 2.5s, and a capture inside that window ships a blank
 * page. Scroll-driven animations (the reading line) run for as long as the
 * page does, so only those on the document timeline count.
 */
async function settled(selector) {
  await waitFor(`(() => { if (document.documentElement.hasAttribute('data-reveal-armed')) return false; const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; for (let n = el; n && n !== document.body; n = n.parentElement) { if (parseFloat(getComputedStyle(n).opacity) < 1) return false; } return document.getAnimations().filter(a => a.timeline === document.timeline && a.playState === 'running' && a.effect && a.effect.getTiming().iterations !== Infinity).length === 0; })()`);
  await sleep(400);
}
/*
 * Back to the top of the page, and stay there. The analysis workspace
 * scrolls itself to the CV editor on load, while every capture here clips
 * from the top of the document; a capture of an off-screen region comes
 * back as bare background.
 */
async function toTop() {
  for (let i = 0; i < 10; i++) {
    await evaluate("(() => { window.scrollTo(0, 0); return true; })()");
    await sleep(500);
    if (await evaluate("window.scrollY === 0")) { await sleep(500); if (await evaluate("window.scrollY === 0")) return; }
  }
  throw new Error("the page would not stay at the top");
}
async function shot(name, clip) {
  // Hide the Next dev badge before capturing.
  await evaluate("(() => { const p = document.querySelector('nextjs-portal'); if (p) p.style.display = 'none'; return true; })()");
  const r = await send("Page.captureScreenshot", { format: "png", ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
  fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(r.result.data, "base64"));
  console.log(`${name}.png`);
}
async function frame(width, height, mobile = false) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile });
  await sleep(500);
}

async function connect() {
  let page; for (let i = 0; i < 60; i++) { try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); page = l.find((t) => t.type === "page"); if (page) break; } catch {} await sleep(250); }
  if (!page) throw new Error("edge did not expose a page target");
  await new Promise((res, rej) => { ws = new WebSocket(page.webSocketDebuggerUrl); ws.onopen = res; ws.onerror = rej; ws.onmessage = (m) => { const msg = JSON.parse(m.data); if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); } }; });
  await send("Page.enable");
  /*
   * Reduced motion, so a number is its value and not a frame of it counting
   * up — a phone shot once shipped reading 68 for a 72. The screens are
   * stills; nothing in them should be mid-flight.
   */
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
}
/* Wait for the debug port to go quiet after a browser exits, so the next one can bind it. */
async function closed() { for (let i = 0; i < 40; i++) { try { await fetch(`http://127.0.0.1:${PORT}/json`); await sleep(250); } catch { return; } } }

try {
  await connect();
  await frame(1440, 900);
  await goto(`${BASE}/signin`);
  if (await evaluate("location.pathname.startsWith('/signin')")) {
    await evaluate(`(() => { const set = (sel, v) => { const el = document.querySelector(sel); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }; set('input[name="email"]', 'demo@hirelens.app'); set('input[name="password"]', 'hirelens2026'); document.querySelector('form').requestSubmit(); return true; })()`);
    await waitFor("location.pathname.startsWith('/home')");
  }
  /*
   * The signed-in app as it is now (2026-11 redesign): Home is /home, the
   * analysis is one workspace with #overview / #requirements sections, the
   * board is /applications, and the coach is /interview. The analysis shown
   * is the demo account's Stripe check, its best match.
   */
  await goto(`${BASE}/home`);
  await waitFor("!!document.querySelector('.lens') && document.body.innerText.length > 800");
  await settled(".lens");
  await shot("dashboard", { x: 0, y: 0, width: 1440, height: 900 });

  const base = "/analysis/anl_demo_stripe_payments";

  await goto(`${BASE}${base}`);
  await waitFor("!!document.querySelector('#overview') && document.body.innerText.length > 800");
  await settled("#overview");
  await toTop();
  await shot("analysis", { x: 0, y: 0, width: 1440, height: 900 });
  // The requirements, scrolled into view.
  await evaluate("(() => { document.querySelector('#requirements').scrollIntoView({ block: 'start' }); window.scrollBy(0, -110); return true; })()");
  await sleep(1200);
  await shot("requirements");

  await goto(`${BASE}/applications`);
  await waitFor("document.body.innerText.length > 400");
  await shot("board", { x: 0, y: 0, width: 1440, height: 900 });

  await goto(`${BASE}/interview`);
  await waitFor("!!document.querySelector('.coach-orb') && document.body.innerText.length > 300");
  await shot("interview", { x: 0, y: 0, width: 1440, height: 900 });

  await goto(`${BASE}/inbox`);
  await waitFor("document.body.innerText.length > 200");
  await shot("inbox", { x: 0, y: 0, width: 1440, height: 900 });

  // Phone: a browser that is really phone-sized. See `launch`.
  const { cookies } = await send("Network.getCookies", { urls: [BASE] }).then((r) => r.result);
  try { ws.close(); } catch {}
  closeBrowser(edge, PROFILE); await closed();
  const PHONE_PROFILE = PROFILE + "-phone-" + Date.now();
  edge = launch(390, 844, PHONE_PROFILE);
  await connect();
  await send("Network.setCookies", { cookies: cookies.map(({ name, value, domain, path, httpOnly, secure, expires }) => ({ name, value, domain, path, httpOnly, secure, expires })) });
  await frame(390, 844, true);
  /*
   * Re-apply the phone frame after every navigation. Headless Edge rebuilds
   * the window on navigation at the launch size, and a `position: fixed`
   * element then lays out against that height until the override is set
   * again — which is how the tab bar ended up 40px below the capture.
   */
  /*
   * Navigate, then re-assert the frame until the page reports it. The
   * window itself is 483 wide — Windows will not open one narrower — and
   * the override that narrows it to 390×844 is occasionally dropped while
   * a heavy page is still hydrating. Re-apply until the page reports the
   * size, reload if it never does, and give up loudly rather than ship a
   * screen laid out at the wrong width: three phones at three sizes was
   * exactly what made the set look wrong, and scaling the odd one down
   * only hid it.
   */
  const phonePage = async (url) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await goto(url);
      for (let i = 0; i < 12; i++) {
        await frame(390, 844, true);
        const v = await evaluate("({ w: innerWidth, h: innerHeight })");
        if (v.w === 390 && v.h === 844) return;
        await sleep(400);
      }
    }
    throw new Error(`phone frame never settled at 390×844 on ${url}`);
  };
  const phoneClip = async () => {
    const v = await evaluate("({ w: innerWidth, h: innerHeight })");
    if (v.w !== 390 || v.h !== 844) throw new Error(`phone frame drifted to ${v.w}×${v.h} before capture`);
    return { x: 0, y: 0, width: 390, height: 844 };
  };
  /* Every phone screen ships at 780×1688 (390×844 @2x); anything else is a bug upstream. */
  const normalise = async (name) => {
    const sharp = (await import("sharp")).default;
    const meta = await sharp(path.join(OUT, `${name}.png`)).metadata();
    if (meta.width !== 780 || meta.height !== 1688) throw new Error(`${name}.png came out ${meta.width}×${meta.height}`);
  };
  // Every phone shot waits for the tab bar: it is rendered by a client
  // component after hydration, and a capture that races it ships a screen
  // with no chrome at the bottom.
  const tabs = "!!document.querySelector('nav[aria-label=\"Main\"] a')";
  await phonePage(`${BASE}${base}`);
  await waitFor("!!document.querySelector('#overview') && document.body.innerText.length > 800"); await waitFor(tabs); await settled("#overview"); await toTop();
  await shot("phone-analysis", await phoneClip()); await normalise("phone-analysis");
  // Phone: Home and the interview coach, for the three-phone section.
  await phonePage(`${BASE}/home`);
  await waitFor("!!document.querySelector('.lens') && document.body.innerText.length > 800"); await waitFor(tabs); await sleep(800);
  await shot("phone-dashboard", await phoneClip()); await normalise("phone-dashboard");
  await phonePage(`${BASE}/interview`);
  await waitFor("!!document.querySelector('.coach-orb') && document.body.innerText.length > 300"); await waitFor(tabs); await sleep(800);
  await shot("phone-interview", await phoneClip()); await normalise("phone-interview");
} catch (e) { console.error("shoot error:", e.message); } finally { try { ws?.close(); } catch {} closeBrowser(edge, PROFILE); }
