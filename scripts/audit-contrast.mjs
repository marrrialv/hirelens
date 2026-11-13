/*
 * Contrast, measured against the pixel that is actually painted behind
 * each line of text.
 *
 * Three earlier versions of this harness guessed the background by walking
 * up the DOM, and each guess was wrong in a different way:
 *
 *   - it stopped at the first non-transparent layer, so a 5.5% wash read
 *     as a solid fill and accent text on it scored 1:1;
 *   - it stopped at body, which paints UNDER the fixed colour field, so a
 *     translucent card over that field reported a pass at 4.18:1;
 *   - substituting the field's darkest pixel instead made every reading a
 *     worst case that corresponds to no actual position on the page.
 *
 * There is no walk that gets this right, because the field is a blurred
 * sibling layer and what is behind a given word depends on where that word
 * is. So: hide every glyph, screenshot the page, and read the pixel under
 * each element's own box. That is the background, by definition.
 *
 *   node scripts/audit-contrast.mjs            # every route
 *
 * Needs the dev server on :3010. Run it with no arguments: Git Bash on
 * Windows rewrites a /route argument into C:/Program Files/Git/route.
 */
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";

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

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PROFILE = path.join(process.env.TEMP, "hl-c2-" + Date.now());
const PORT = 9377;
const edge = spawn(
  EDGE,
  [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
    "--user-data-dir=" + PROFILE, "--window-size=1440,900",
    "--force-device-scale-factor=1", "--remote-debugging-port=" + PORT, "about:blank",
  ],
  { stdio: "ignore" },
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let id = 0;
const pending = new Map();
let ws;
const send = (m, p = {}) => {
  const me = ++id;
  ws.send(JSON.stringify({ id: me, method: m, params: p }));
  return new Promise((r) => pending.set(me, r));
};
const ev = async (e) => {
  const r = await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true });
  const x = r.result && r.result.exceptionDetails;
  if (x) throw new Error("page: " + ((x.exception && x.exception.description) || x.text));
  return r.result && r.result.result && r.result.result.value;
};
const goto = async (u) => {
  await send("Page.navigate", { url: u });
  const want = new URL(u).pathname;
  for (let i = 0; i < 120; i++) {
    if (await ev("document.readyState === 'complete' && location.pathname === " + JSON.stringify(want))) break;
    await sleep(250);
  }
  await sleep(2200);
};

const COLLECT = [
  "(() => {",
  "  const parse = (s) => s.slice(s.indexOf('(')+1, s.lastIndexOf(')')).split(',').map(x => parseFloat(x.trim()));",
  "  const out = [];",
  "  for (const el of document.querySelectorAll('h1,h2,h3,h4,p,span,a,li,dt,dd,button,label')) {",
  "    const t = (el.textContent || '').trim();",
  "    if (!t || t.length < 3 || el.children.length) continue;",
  "    const s = getComputedStyle(el);",
  "    if (s.visibility === 'hidden' || s.display === 'none' || s.opacity === '0') continue;",
  "    if (el.closest('[aria-hidden=\"true\"], .sr-only, nextjs-portal')) continue;",
  "    const d = el.closest('details'); if (d && !d.open) continue;",
  "    const r = el.getBoundingClientRect();",
  "    if (r.width < 8 || r.height < 6) continue;",
  "    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;",
  "    const c = parse(s.color);",
  "    const px = parseFloat(s.fontSize), bold = parseInt(s.fontWeight) >= 600;",
  /* Gradient text paints its glyphs with its background and has a
     transparent colour, so its colour says nothing: score each stop. */
  "    const clip = s.backgroundClip || s.webkitBackgroundClip;",
  "    const stops = clip === 'text' && s.backgroundImage !== 'none' ? (s.backgroundImage.match(/rgba?\\([^)]*\\)/g) || []).map(parse) : null;",
  "    out.push({",
  "      text: t.slice(0, 44), color: c, alpha: c.length > 3 ? c[3] : 1, px: Math.round(px), stops,",
  "      need: (px >= 24 || (px >= 18.66 && bold)) ? 3 : 4.5,",
  "      x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2),",
  "    });",
  "  }",
  "  return out;",
  "})()",
].join("\n");

const HIDE_TEXT =
  "const s = document.createElement('style'); s.id = 'hl-hide-text';" +
  " s.textContent = '*{color:transparent !important;text-shadow:none !important;-webkit-text-fill-color:transparent !important}" +
  " [data-hl-clip]{background-image:none !important}';" +
  /* Gradient glyphs are background, which hiding the colour leaves painted. */
  " document.querySelectorAll('*').forEach(e => { const cs = getComputedStyle(e);" +
  " if ((cs.backgroundClip || cs.webkitBackgroundClip) === 'text') e.setAttribute('data-hl-clip', ''); });" +
  " document.head.appendChild(s); true";

const sampleScript = (shot, boxes) =>
  [
    "(async () => {",
    "  const img = new Image();",
    "  img.src = 'data:image/png;base64," + shot + "';",
    "  await img.decode();",
    "  const c = document.createElement('canvas');",
    "  c.width = img.width; c.height = img.height;",
    "  const ctx = c.getContext('2d', { willReadFrequently: true });",
    "  ctx.drawImage(img, 0, 0);",
    "  const boxes = " + JSON.stringify(boxes) + ";",
    "  const sx = img.width / window.innerWidth, sy = img.height / window.innerHeight;",
    "  return boxes.map(b => {",
    "    const px = Math.min(img.width - 1, Math.max(0, Math.round(b.x * sx)));",
    "    const py = Math.min(img.height - 1, Math.max(0, Math.round(b.y * sy)));",
    "    const d = ctx.getImageData(px, py, 1, 1).data;",
    "    return [d[0], d[1], d[2]];",
    "  });",
    "})()",
  ].join("\n");

const lum = (c) => {
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const ratio = (a, b) => {
  const p = [lum(a), lum(b)].sort((m, n) => n - m);
  return (p[0] + 0.05) / (p[1] + 0.05);
};
const over = (fg, a, bg) => [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a));

const SIGNIN =
  "(() => { const set = (s, v) => { const el = document.querySelector(s);" +
  " Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);" +
  " el.dispatchEvent(new Event('input', { bubbles: true })); };" +
  " set('input[name=\"email\"]', 'demo@hirelens.app');" +
  " set('input[name=\"password\"]', 'hirelens2026');" +
  " document.querySelector('form').requestSubmit(); return true; })()";

const ALL_ROUTES = [
  "/", "/pricing", "/example", "/home", "/cv", "/cv?lens=anl_demo_stripe_payments", "/dashboard", "/applications", "/applications/app_demo_1",
  "/compare", "/profile", "/settings", "/inbox", "/interview", "/start?stage=no-replies",
  "/analysis/anl_demo_stripe_payments", "/analysis/anl_demo_stripe_payments/cv",
  "/analysis/anl_demo_stripe_payments/interview", "/analysis/anl_demo_stripe_payments/company",
];

try {
  let page;
  for (let i = 0; i < 60; i++) {
    try {
      const l = await (await fetch("http://127.0.0.1:" + PORT + "/json")).json();
      page = l.find((t) => t.type === "page");
      if (page) break;
    } catch {}
    await sleep(250);
  }
  await new Promise((res, rej) => {
    ws = new WebSocket(page.webSocketDebuggerUrl);
    ws.onopen = res;
    ws.onerror = rej;
    ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    };
  });
  await send("Page.enable");

  await goto("http://localhost:3010/signin");
  if (await ev("!!document.querySelector('form input[type=email]')")) {
    await ev(SIGNIN);
    for (let i = 0; i < 80; i++) {
      if (await ev("(location.pathname.startsWith('/home') || location.pathname.startsWith('/dashboard'))")) break;
      await sleep(500);
    }
    await sleep(2000);
  }

  const routes = process.argv.slice(2).length ? process.argv.slice(2) : ALL_ROUTES;
  let total = 0;
  for (const r of routes) {
    await goto("http://localhost:3010" + r);
    await ev("document.documentElement.classList.remove('dark'); true");
    /* Freeze the field so the measure pass and the screenshot agree. */
    await ev(
      "document.querySelectorAll('.mesh, .mesh-page').forEach(m => m.setAttribute('data-paused', ''));" +
        " document.getAnimations().forEach(a => { try { a.pause(); } catch {} }); true",
    );
    const boxes = await ev(COLLECT);
    await ev(HIDE_TEXT);
    await sleep(400);
    const shot = (await send("Page.captureScreenshot", { format: "png" })).result.data;
    await ev(
      "const n = document.getElementById('hl-hide-text'); if (n) n.remove();" +
        " document.querySelectorAll('[data-hl-clip]').forEach(e => e.removeAttribute('data-hl-clip')); true",
    );
    const grounds = await ev(sampleScript(shot, boxes));
    const fails = [];
    boxes.forEach((b, i) => {
      const g = grounds[i];
      const paint = (col) => (col.length > 3 && col[3] < 1 ? over(col, col[3], g) : col);
      const c = b.stops && b.stops.length
        ? Math.min(...b.stops.map((stop) => ratio(paint(stop), g)))
        : ratio(b.alpha < 1 ? over(b.color, b.alpha, g) : b.color, g);
      if (c < b.need) fails.push({ ...b, ratio: Math.round(c * 100) / 100, ground: g });
    });
    fails.sort((a, b) => a.ratio - b.ratio);
    total += fails.length;
    console.log(String(fails.length).padStart(3) + "  " + r);
    for (const f of fails.slice(0, 4)) {
      console.log("        " + f.ratio + ":1 (needs " + f.need + ") " + f.px + "px on rgb(" + f.ground + ")  \"" + f.text + "\"");
    }
  }
  console.log("\n" + total + " failing lines across " + routes.length + " routes.");
} catch (e) {
  console.error("error:", e.message);
  console.error(e.stack);
} finally {
  try { ws && ws.close(); } catch {}
  closeBrowser(edge, PROFILE);
}
