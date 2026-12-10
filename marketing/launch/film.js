/* "Meet HireLens": the motion. Every frame is a pure function of t: seek(t) sets the
   whole page, so any frame can be rendered, or checked, on its own.
   The timings are the reference's, scene by scene (.reanimate/meet-hirelens/spec.md). */
"use strict";
const DUR = 35.1333;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, p) => a + (b - a) * p;
const P = (t, t0, d) => clamp((t - t0) / d);
const inQ = (p) => p * p, inC = (p) => p * p * p, outC = (p) => 1 - (1 - p) ** 3, outE = (p) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p));
const ioC = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const back = (p) => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;
/* what is left of a decelerating move that starts at t0 */
const decay = (t, t0, tau) => (t <= t0 ? 1 : Math.exp(-(t - t0) / tau));
const kf = (t, ks) => {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) { const [a, x] = ks[i - 1], [b, y] = ks[i]; return mix(x, y, (t - a) / (b - a)); }
  return ks[ks.length - 1][1];
};
const path = (t, ks) => { // Catmull-Rom through [t, x, y]
  const n = ks.length;
  if (t <= ks[0][0]) return [ks[0][1], ks[0][2]];
  if (t >= ks[n - 1][0]) return [ks[n - 1][1], ks[n - 1][2]];
  let i = 0; while (t > ks[i + 1][0]) i++;
  const p0 = ks[Math.max(0, i - 1)], p1 = ks[i], p2 = ks[i + 1], p3 = ks[Math.min(n - 1, i + 2)], d = p2[0] - p1[0], u = (t - p1[0]) / d, u2 = u * u, u3 = u2 * u;
  const f = (k) => { const m1 = ((p2[k] - p0[k]) / (p2[0] - p0[0] || 1)) * d, m2 = ((p3[k] - p1[k]) / (p3[0] - p1[0] || 1)) * d; return (2 * u3 - 3 * u2 + 1) * p1[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[k] + (u3 - u2) * m2; };
  return [f(1), f(2)];
};
const S = (e, o) => { for (const k in o) e.style[k] = o[k]; };
const T = (e, x, y, s = 1, r = 0) => { e.style.transform = `translate(${x}px,${y}px)` + (r ? ` rotate(${r}deg)` : "") + (s !== 1 ? ` scale(${s})` : ""); };
const show = (id, on) => { $(id).style.visibility = on ? "visible" : "hidden"; return on; };
const vis = (e, on) => { e.style.visibility = on ? "inherit" : "hidden"; };

/* ---------------------------------------------------------------- measure */
const M = {};
function measure() {
  const edges = (e) => { const r = [0], b = e.getBoundingClientRect().left; for (const s of e.children) r.push(s.getBoundingClientRect().right - b); return r; };
  const run = (n, pre, gap) => { let x = 0; const o = []; for (let i = 0; i < n; i++) { o.push(x); x += $(pre + i).getBoundingClientRect().width + gap; } return [o, x - gap]; };
  const w = (id) => $(id).getBoundingClientRect().width;
  M.t1 = edges($("s1t")); M.t11 = edges($("s11t"));
  M.sub = run(SUB.length, "sw", 13); M.s6 = run(4, "g", 12); M.s7 = run(S7.length, "h", 11);
  M.tag = w("s1tt"); M.hl = w("hlt"); M.yr = w("yr"); M.w2 = w("w2"); M.w3 = w("w3"); M.w1 = $("w1t").getComputedTextLength();
  M.w2x = [...$("w2").children].map((s) => { const r = s.getBoundingClientRect(); return r.left - $("w2").getBoundingClientRect().left + r.width / 2; });
  M.pt2 = w("t2");
  M.kao = TAG.indexOf("(");
}
/* typing: how many letters show, and the line's width gliding between them */
const typedN = (t, t0, per, n) => clamp(Math.floor((t - t0) / per) + 1, 0, n);
const typedW = (t, t0, per, w) => { const x = clamp((t - t0) / per, 0, w.length - 1), i = Math.floor(x); return i >= w.length - 1 ? w[w.length - 1] : mix(w[i], w[i + 1], ioC(x - i)); };
/* The mark's one gesture, where the reference's face blinks: its arrow dips back and springs up. */
const hop = (t, at) => { const p = (t - at) / 0.3; return p < 0 || p > 1 ? 0 : p < 0.35 ? outC(p / 0.35) : 1 - back(clamp((p - 0.35) / 0.65)); };
function drawMark(id, t, t0, hops) {
  const g = $(id).children; let k = 0; for (const h of hops) k += hop(t, h);
  const a = outE(P(t, t0 + 0.1, 0.4)), u = outE(P(t, t0, 0.35)), l = outE(P(t, t0 + 0.05, 0.35));
  S(g[1], { transform: `translate(0px,${(1 - u) * 16}px)`, opacity: clamp((t - t0) / 0.1) });
  S(g[2], { transform: `translate(0px,${(1 - l) * 18}px)`, opacity: clamp((t - t0 - 0.04) / 0.1) });
  S(g[0], { transform: `translate(${(1 - a) * -15 - k * 3.4}px,${(1 - a) * 15 + k * 3.4}px)`, opacity: clamp((t - t0 - 0.08) / 0.1) });
}

/* --------------------------------------------------------- 1 · the sky, 0–3.60 */
const SUB_T = [1.45, 1.75, 1.9, 2.2, 2.45, 2.7, 2.95, 3.1];
/* The employers' tiles. They sit outside the colour wash, so every mark keeps its own colours;
   they pop in on the page's stagger while the camera pulls back, and stay at the edges of the
   close shot with the page's own note under them. */
function tiles1(t, close, at, cam, big) {
  const el = $("s1emp"); el.style.transform = cam;
  EMPLOYERS.forEach((_, i) => {
    const t0 = 0.26 + (i % 5) * 0.075 + (i > 4 ? 0.04 : 0), p = P(t, t0, 0.34), [x, y] = at(i);
    S($("em" + i), { opacity: close ? 1 : P(t, t0, 0.08), transform: `translate(${x}px,${y + (close ? 5 * Math.sin(t * 1.7 + i * 1.3) : 16 * (1 - outC(p)))}px) scale(${(close ? 1 : mix(0.6, 1, back(p))) * big})` });
  });
  $("s1note").style.opacity = 0.82 * outC(P(t, 0.95, 0.3));
}
/* the opening colour: a warm wash, then once round the hue wheel to blue (vertical.js uses it too) */
function sky1(t) {
  const hue = kf(t, [[0, 190], [0.18, 188], [0.28, 205], [0.36, 120], [0.42, 60], [0.5, 14], [0.6, -44], [0.66, -10], [0.74, 44], [0.82, 24], [0.92, 6], [1.02, 0]]);
  const sat = kf(t, [[0, 1], [0.2, 0.9], [0.3, 0.42], [0.42, 0.4], [0.5, 0.5], [0.6, 0.34], [0.7, 0.45], [0.82, 0.85], [1, 1]]), bri = kf(t, [[0, 1.1], [0.2, 1.16], [0.32, 1.34], [0.48, 1.42], [0.62, 1.4], [0.8, 1.22], [1, 1]]);
  const blur = 64 * (1 - outC(P(t, 0, 0.46)));
  $("s1f").style.filter = t < 1.05 ? `hue-rotate(${hue}deg) saturate(${sat}) brightness(${bri})` : "none";
  $("s1sky").style.filter = blur > 0.4 ? `blur(${blur}px)` : "none";
  $("s1o1").style.opacity = kf(t, [[0, 0.97], [0.1, 0.92], [0.2, 0.78], [0.3, 0.38], [0.44, 0]]);
  $("s1o2").style.opacity = kf(t, [[0.12, 0], [0.32, 0.75], [0.58, 0.7], [0.78, 0.3], [0.95, 0]]);
}
function scene1(t) {
  if (!show("s1", t < 3.6)) return;
  const close = t >= 1.5, s = 1 + 0.9 * Math.exp(-t / 0.25), up = -165 * inQ(P(t, 3.15, 0.45));
  const wideX = close ? 0 : -52 * inC(P(t, 1.2, 0.3)), slide = close ? 250 * decay(t, 1.5, 0.23) : 0;
  sky1(t);
  if (close) $("s1sky").style.transform = `translate(${slide * 0.8 + 236 + 70 * decay(t, 1.5, 0.55) - 6 * (t - 1.5)}px,${up * 0.9 - 110}px) scale(${1.5 + 0.03 * decay(t, 1.5, 0.6)})`;
  else T($("s1sky"), wideX * 0.55 - 9 * t, 0, 1.07 + 0.42 * Math.exp(-t / 0.28) + 0.014 * (1.5 - t));
  tiles1(t, close, (i) => EMP[i][close ? 1 : 0], close ? `translate(${slide * 1.25}px,${up * 1.12}px)` : `translate(${wideX}px,0px) scale(${s})`, close ? 1.42 : 1.3);
  $("s1note").style.transform = `translate(${close ? slide : wideX}px,${up}px)`;
  // title, caret and mark: laid out at rest, then one camera
  const n = typedN(t, 0.06, 0.068, NAME.length), w = typedW(t, 0, 0.068, M.t1), cx = 937, tx = cx - w / 2;
  [...$("s1t").children].forEach((c, i) => (c.style.opacity = i < n ? 1 : 0));
  $("s1txt").style.transform = close ? `translate(${slide - 0.97 * cx + 20}px,${up + 603 - 529 * 1.97}px) scale(1.97)` : `translate(${wideX}px,0px) translate(960px,540px) scale(${s}) translate(-960px,-540px)`;
  S($("s1t"), { left: tx + "px", top: "468px" });
  const on = t < 1.16 || (t >= 1.58 && t < 1.86) || (t >= 2.16 && t < 2.56) || (t >= 2.86 && t < 3.22) || t >= 3.53;
  S($("s1c"), { left: (n ? tx + M.t1[n] + 9 : cx - 80) + "px", top: "462px", width: "12px", height: "141px", opacity: on ? 1 : 0 });
  T($("s1logo"), cx - 72, 322); drawMark("mk1", t, 0.36, [0.74, 1.12, 2.55, 2.95]);
  const sx = 957 - M.sub[1] / 2;
  SUB.forEach((_, i) => { const p = outC(P(t, SUB_T[i], 0.2)); S($("sw" + i), { opacity: close ? p : 0, transform: `translate(${sx + M.sub[0][i] + slide + 42 * (1 - p)}px,${762 + up}px)` }); });
  // pointer, then its name tag
  const X = t < 1.5 ? kf(t, [[1.2, 1950], [1.3, 1905], [1.49, 1858]]) : 1344 + 424 * Math.exp(-(t - 2) / 0.18), Y = t < 1.5 ? 990 : Math.min(649 + 180 * Math.exp(-(t - 2) / 0.15), 1000);
  const ang = t < 1.5 ? 0 : t < 2 ? -180 : -180 * Math.exp(-(t - 2) / 0.11);
  vis($("s1p"), (t > 1.2 && t < 1.5) || t >= 1.8);
  $("s1p").style.transform = `translate(${X}px,${Y + up}px) rotate(${ang + 8}deg)` + (t < 1.5 ? " scale(.62)" : "") + " translate(-25px,-25px)";
  const tp = outE(P(t, 2.16, 0.62)), tx2 = 60 * decay(t, 2.14, 0.12), to = t > 2.14 ? 1 : 0;
  S($("s1tag"), { width: 30 + (M.tag + 18) * tp + "px", opacity: to, transform: `translate(${tx2}px,${up}px)` });
  S($("s1tt"), { opacity: to, transform: `translate(${tx2}px,${up}px)` });
  const L = $("s1tt").children;
  for (let i = M.kao; i < L.length; i++) { const q = outC(P(t, 2.16 + (i - M.kao) * 0.045, 0.3)); S(L[i], { transform: `translate(0px,${-22 * (1 - q)}px) rotate(${-50 * (1 - q)}deg)`, opacity: q }); }
}

/* ------------------------------- the mascot lives through scenes 2, 3 and 4 */
const PTR2 = [[4.12, 2060, 770], [4.2, 1900, 735], [4.3, 1713, 707], [4.4, 1526, 657], [4.5, 1294, 591], [4.6, 1218, 571], [4.7, 1193, 561], [4.8, 1177, 576], [4.9, 1122, 657], [5.0, 930, 753], [5.1, 829, 753], [5.2, 788, 733], [5.25, 768, 702], [5.317, 758, 677], [5.36, 757, 675], [5.5, 775, 690], [5.58, 880, 600], [5.65, 1180, 580], [5.72, 1505, 590], [5.78, 1760, 620], [5.86, 2000, 660]];
const BLINKS = [[3.68, 3.8], [5.02, 5.1], [6.6, 6.7], [9.0, 9.1], [9.9, 10.0], [11.2, 11.3], [12.35, 12.45]];
function mascot(t) {
  if (!show("mascot", t >= 3.6 && t < 12.88)) return;
  let y = 600, s = 1;
  if (t < 5.35) y += 235 * decay(t, 3.6, 0.15);
  else if (t < 8.23) { const p = 1 - Math.exp(-(t - 5.35) / 0.14); s = mix(1, 0.535, p); y += -8 * p - 150 * inQ(P(t, 7.75, 0.48)); }
  else { s = 0.5; y = 178 + 112 * decay(t, 8.23, 0.1); }
  $("mascot").style.transform = `translate(0px,${y - 600}px) scale(${s})`;
  const pw = 668 - 608 * Math.exp(-Math.max(0, t - 3.6) / 0.13);
  S($("pill"), { width: pw + "px", left: -pw / 2 + "px" });
  const blink = BLINKS.some(([a, b]) => t >= a && t < b);
  $("eo").style.opacity = blink ? 0 : 1; $("ec").style.opacity = blink ? 1 : 0;
  let lx = 0, ly = 0;
  if (t < 5.6) { const [px, py] = path(t, PTR2), a = outC(P(t, 4.2, 0.3)) * (1 - P(t, 5.3, 0.15)); lx = clamp((px - 960) / 22, -20, 20) * a; ly = clamp((py - 486) / 20, -12, 12) * a; }
  else if (t > 8.5) { const p = outC(P(t, t < 10.6 ? 8.5 : t < 11.88 ? 10.6 : 11.9, 0.25)); lx = mix(t < 10.6 ? 0 : t < 11.88 ? -16 : 16, t >= 10.6 && t < 11.88 ? 16 : -16, p); ly = 12; }
  $("eyes").style.transform = `translate(${lx}px,${ly}px)`;
}
function pointers2(t) {
  const on = t > 4.15 && t < 5.9; for (const id of ["p2a", "p2b", "ripple"]) show(id, on); if (!on) return;
  const [x, y] = path(t, PTR2), [bx, by] = path(t - 0.045, PTR2), [cx, cy] = path(t - 0.1, PTR2), v = Math.hypot(bx - cx, by - cy);
  const a = v > 40 ? (Math.atan2(by - cy, bx - cx) * 180) / Math.PI : 0;
  $("p2a").style.transform = `translate(${x}px,${y}px) scale(${t > 5.3 && t < 5.38 ? 0.86 : 1})`;
  $("p2b").style.transform = `translate(${bx + 70}px,${by + 45}px) rotate(${a * clamp((v - 40) / 90)}deg) translate(-17px,-17px)`;
  $("ripple").innerHTML = t < 5.4 ? `<svg width=360 height=360 viewBox="-180 -180 360 360">${[0, 1, 2].map((i) => { const p = (t * 1.5 + i / 3) % 1; return `<circle r=${40 + 130 * p} fill=none stroke="#0356EB" stroke-opacity="${0.1 * (1 - p)}" stroke-width=3 />`; }).join("")}</svg>` : "";
  $("ripple").style.transform = `translate(${bx + 70 - 180}px,${by + 45 - 180}px)`;
}
function scene2(t) { if (show("s2", t >= 3.6 && t < 5.36)) $("s2").style.backgroundPosition = `0 ${(120 * decay(t, 3.6, 0.15)).toFixed(1)}px`; }

/* ---------------- what plays inside the windows, on each window's own clock */
function playX(root, q) {
  const p = outC(P(q, 0.15, 0.9));
  root.querySelector(".ring").setAttribute("stroke-dasharray", `${RING_C * 0.72 * p} 999`);
  root.querySelector(".pct").textContent = Math.round(72 * p) + "%";
  root.querySelector(".seg").style.clipPath = `inset(0 ${100 - 100 * outC(P(q, 0.3, 0.8))}% 0 0)`;
  root.querySelectorAll(".xr b").forEach((b, i) => { const z = outC(P(q, 0.25 + i * 0.16, 0.22)); S(b, { opacity: z, transform: `translate(${14 * (1 - z)}px,0)` }); });
}
function playF(root, q) {
  root.querySelector(".st1").setAttribute("stroke-dasharray", `${100 * outC(P(q, 0.2, 0.4))} 200`);
  root.querySelector(".st2").setAttribute("stroke-dasharray", `${100 * outC(P(q, 0.6, 0.25))} 200`);
  const z = outC(P(q, 0.46, 0.3)); S(root.querySelector(".sug"), { opacity: z, transform: `translate(${26 * (1 - z)}px,0)` });
}
function playB(root, q, zoom) {
  root.querySelector(".tip").style.opacity = outC(P(q, 0.15, 0.22));
  root.querySelector(".bd").style.transform = zoom ? "translate(-943px,-262px) scale(2.05)" : "none";
}

/* --------------------------------------------------- 3 · the desktop, 5.33–8.23 */
function scene3(t) {
  if (!show("s3", t >= 5.33 && t < 8.23)) return;
  const r = kf(t, [[5.33, 0], [5.383, 247], [5.45, 419], [5.517, 960], [5.583, 1230]]), cy = 528, open = t >= 5.583, out = -150 * inQ(P(t, 7.75, 0.48));
  $("desk").style.clipPath = open ? "none" : `circle(${r}px at 960px ${cy}px)`;
  vis($("s3bg"), !open);
  const hue = kf(t, [[6.76, 0], [6.95, 34], [7.1, 178], [7.25, 80], [7.35, 58], [7.5, 190], [7.65, 70], [7.78, 36], [7.92, 0]]);
  const sat = kf(t, [[6.76, 1], [7.1, 0.72], [7.35, 0.72], [7.55, 0.5], [7.75, 0.45], [7.92, 1]]), bri = kf(t, [[6.76, 1], [7.1, 1.28], [7.35, 1.15], [7.55, 1.4], [7.75, 1.12], [7.92, 1]]);
  S($("dwall"), { filter: hue ? `hue-rotate(${hue}deg) saturate(${sat}) brightness(${bri})` : "none", transform: `translate(0px,${out * 0.3}px) scale(${mix(1.6, 1.1, outC(P(t, 5.36, 0.4)))})` });
  S($("bar"), { opacity: P(t, 5.5, 0.1), transform: `translate(0px,${out}px)` });
  const win = (id, x, y, t0) => { const p = outC(P(t, t0, 0.38)); S($(id), { opacity: p, transform: `translate(${x + 14 * (1 - p)}px,${y + 26 * (1 - p) + out}px) scale(${0.9 * mix(0.975, 1, p)})` }); };
  win("dL", -28, 142, 5.45); win("dR", 1200, 83, 5.56); win("dB", 871, 714, 5.66);
  playX($("wR"), t - 5.75); playF($("wL"), t - 5.6); playB($("wB"), -1, false);
  const p = outE(P(t, 5.48, 0.5)), full = DOCK.length * 72 + (DOCK.length - 1) * 16 + 44, w = mix(24, full, p), h = mix(20, 98, outE(P(t, 5.48, 0.28)));
  S($("dock"), { left: 960 - w / 2 + "px", width: w + "px", height: h + "px", top: 1005 - h / 2 + "px", borderRadius: Math.min(30, h / 2) + "px", opacity: t > 5.48 ? 1 : 0, transform: `translate(0px,${out * 0.6}px)` });
  vis($("rim"), !open);
  if (!open) S($("rim"), { left: 960 - r + "px", top: cy - r + "px", width: 2 * r + "px", height: 2 * r + "px", boxShadow: `inset 0 0 ${r * 0.1}px ${r * 0.03}px rgba(2,48,160,.55), inset ${r * 0.05}px ${r * 0.07}px ${r * 0.09}px rgba(255,255,255,.75), inset 0 0 0 3px rgba(255,255,255,.35)`, background: "radial-gradient(circle at 32% 20%,rgba(255,255,255,.5) 0,rgba(255,255,255,0) 34%),radial-gradient(circle at 78% 88%,rgba(255,255,255,.35) 0,rgba(255,255,255,0) 18%)" });
}

/* -------------------------------------------- 4 · three questions, 8.23–12.88 */
const CUT4 = [8.23, 10.58, 11.88, 12.88];
function scene4(t) {
  if (!show("s4", t >= 8.23 && t < 12.88)) return;
  const k = t < CUT4[1] ? 0 : t < CUT4[2] ? 1 : 2, t0 = CUT4[k], q = t - t0, left = k !== 1, wx = left ? 188 : 806, bx = left ? 1274 : 148;
  const off = 175 * decay(t, t0, 0.115), xs = [10.18, 11.6, 12.62][k], out = -[62, 26, 40][k] * inQ(P(t, xs, CUT4[k + 1] - xs)), y = 258 + off + out;
  $("s4").style.backgroundPosition = `0 ${(off * 0.4 + out * 0.4).toFixed(1)}px`;
  ["w4a", "w4b", "w4c"].forEach((id, i) => { vis($(id), i === k); if (i === k) T($(id), wx, y); });
  const qt = [0.5, 0, 0][k], at = [0.58, 0.07, 0.1][k];
  for (let i = 0; i < 3; i++) { vis($("q" + i), i === k && q >= qt && t < CUT4[k + 1] - 0.05); vis($("a" + i), i === k && q >= at); }
  const p = outC(P(q, qt, 0.2)), ap = back(P(q, at, 0.24)), by = off * 0.7 + out;
  S($("q" + k), { left: bx + "px", top: "440px", clipPath: `inset(-12px ${100 - 115 * p}% -20px -12px)`, transform: `translate(0px,${by}px)` });
  S($("a" + k), { left: bx + "px", top: "524px", transformOrigin: "10px 60px", transform: `translate(0px,${by}px) scale(${mix(0.6, 1, ap)})`, opacity: P(q, at, 0.06) });
  let px, py, lab = "", rip = false;
  if (k === 0) {
    playX($("wa"), q - 0.15); rip = q > 0.6; lab = q < 0.6 ? "" : q < 1.16 ? "Python: partly shown" : "AWS: worth 2 points";
    [px, py] = path(q, [[0.2, 420, 500], [0.5, 520, 360], [0.75, 560, 330], [1.02, 570, 345], [1.3, 470, 545], [2.35, 474, 548]]);
  } else if (k === 1) {
    playF($("wb"), q + 0.22);
    [px, py] = path(q, [[-0.1, 58, 344], [0, 120, 345], [0.1, 270, 345], [0.36, 428, 342], [0.42, 70, 378], [0.6, 268, 376], [0.85, 300, 400], [1.3, 320, 410]]);
  } else {
    const zoom = q >= 0.52; playB($("wc"), q + 0.05, zoom);
    [px, py] = zoom ? path(q, [[0.52, 352, 372], [0.75, 360, 362], [1, 362, 360]]) : path(q, [[0, 690, 500], [0.3, 630, 350], [0.52, 618, 326]]);
  }
  const vx = wx + px, vy = y + py;
  T($("s4p"), vx, vy); $("s4b").style.transform = `translate(${vx + 46}px,${vy + 36}px) translate(-15px,-15px)`; vis($("s4b"), k !== 2 || q < 0.52);
  $("s4l").textContent = lab; vis($("s4l"), !!lab); T($("s4l"), vx - 30, vy - 66);
  $("s4r").innerHTML = rip ? `<svg width=180 height=180 viewBox="-90 -90 180 180">${[0, 1, 2].map((i) => `<circle r=${26 + i * 16 + 6 * Math.sin(q * 7 + i)} fill=none stroke="#0A78FF" stroke-opacity="${0.5 - i * 0.14}" stroke-width=2.5 />`).join("")}</svg>` : "";
  T($("s4r"), vx - 86, vy - 84);
}

/* ----------------------------------------------------- 5 · the note, 12.88–16.05 */
function scene5(t) {
  if (!show("s5", t >= 12.88 && t < 16.05)) return;
  const big = t < 14.0, dy = big ? 157 * decay(t, 12.88, 0.2) : 0, a = inC(P(t, 13.66, 0.34));
  const s = big ? 2.87 * (1 + 0.035 * a) : 1 + 0.07 * decay(t, 14.0, 0.15), blur = big ? 7 * inC(P(t, 13.76, 0.24)) : 7 * decay(t, 14.0, 0.06);
  const ox = big ? -16 * a : 18 * decay(t, 14.0, 0.2) - 150 * inQ(P(t, 15.4, 0.65));
  S($("s5c"), { transform: `translate(${ox}px,${dy}px) scale(${s})`, filter: blur > 0.3 ? `blur(${blur}px)` : "none" });
  $("s5").style.backgroundPosition = `${ox * 0.5}px ${dy * 0.4}px`;
  $("note").style.boxShadow = big ? "none" : "";
  const p = kf(t, [[12.95, 0], [13.15, 0.015], [13.3, 0.085], [13.5, 0.2], [13.6, 0.31], [13.9, 0.48], [14.1, 0.66], [14.4, 0.79], [14.7, 0.9], [15.1, 0.975], [15.25, 1]]), W = M.hl * p;
  S($("hl"), { left: "25px", top: 78 + HL * 46 + 2 + "px", height: "43px", width: t > 12.95 ? mix(5, M.hl + 20, p) + "px" : "0px" });
  $("hlt").style.width = W + "px"; $("n" + HL).style.clipPath = `inset(0 0 0 ${W}px)`;
}

/* ---------------------------------------- 6 · the dots, 16.05–17.05; 7 · the ring */
const S6_T = [0.04, 0.14, 0.3, 0.4];
function scene6(t) {
  if (!show("s6", t >= 16.05 && t < 17.05)) return;
  const q = t - 16.05, m = M.s6;
  $("s6d").style.transform = `scale(${1 + 0.022 * q + 0.055 * inC(P(q, 0.82, 0.18))})`;
  DOTS16.forEach((d, i) => { const t0 = d.k * 0.045 + (d.row ? 0.06 : 0), p = outE(P(q, t0, 0.55)); S($("d6" + i), { left: (d.row ? d.x : mix(d.sx, d.x, p)) + "px", top: (d.row ? mix(d.sy, d.y, p) : d.y) + "px", opacity: q >= t0 ? 1 : 0 }); });
  let shown = 0; S6.forEach((_, i) => (shown += ((i + 1 < 4 ? m[0][i + 1] : m[1]) - m[0][i]) * outC(P(q, S6_T[i], 0.22))));
  S6.forEach((_, i) => { const p = outC(P(q, S6_T[i], 0.2)); S($("g" + i), { opacity: p, left: 960 - shown / 2 + m[0][i] + 30 * (1 - p) + "px" }); });
}
const S7_T = [0.02, 0.09, 0.16, 0.32, 0.45, 0.54, 0.66, 0.84, 1.0, 1.08];
const R_ORD = [0, 8, 4, 12, 1, 7, 9, 15, 2, 6, 10, 14, 3, 5, 11, 13];
function scene7(t) {
  if (!show("s7", t >= 17.05 && t < 19.77)) return;
  const q = t - 17.05, R = 495 - 110 * decay(t, 17.05, 0.16), u = Math.max(0, q - 0.35), rot = u < 1 ? 24 * u * u : 48 * (u - 0.5);
  for (let i = 0; i < 16; i++) { const a = ((i * 22.5 - 90 + rot) * Math.PI) / 180; S($("r" + i), { left: 960 + R * Math.cos(a) + "px", top: 540 + R * Math.sin(a) + "px", opacity: q >= Math.floor(R_ORD.indexOf(i) / 4) * 0.066 ? 1 : 0 }); }
  const x = 962 - M.s7[1] / 2;
  S7.forEach((_, i) => { const p = outC(P(q, S7_T[i], 0.26)); S($("h" + i), { opacity: p, left: x + M.s7[0][i] + 22 * (1 - p) + "px" }); });
}

/* ------------------------------------------------- 8 · two panels, 19.77–23.47 */
function scene8(t) {
  if (!show("s8", t >= 19.77 && t < 23.47)) return;
  T($("pl"), 265 * decay(t, 19.77, 0.16), -312 * inQ(P(t, 22.8, 0.67)));
  T($("pr"), t < 19.83 ? 1200 : 300 * decay(t, 19.83, 0.135), -256 * inQ(P(t, 22.85, 0.64)));
  const tech = (t >= 21.45 && t < 22.2) || t >= 22.65; vis($("cA"), !tech); vis($("cB"), tech);
  const [px, py] = path(t, [[19.8, 560, 330], [20.6, 620, 300], [21.1, 420, 260], [21.4, 560, 215], [21.8, 590, 230], [22.1, 330, 225], [22.4, 300, 250], [22.62, 560, 220], [23, 480, 440], [23.3, 470, 455]]);
  T($("s8p"), px, py);
  document.querySelectorAll("#cB .qrow").forEach((e, i) => (e.style.boxShadow = t >= 23.05 && i === 1 ? "0 0 0 3px #0356EB" : ""));
  T($("t1"), 58 + 34 * decay(t, 19.83, 0.2), 150);
  const a = outE(P(t, 20.28, 0.5)), b = outE(P(t, 20.53, 0.55));
  T($("t2"), 778 - M.pt2 + 90 * (1 - a), 364); $("t2").style.opacity = t >= 20.28 ? 1 : 0;
  T($("t3"), 58 + 92 * (1 - b), 578); $("t3").style.opacity = t >= 20.53 ? 1 : 0;
  // first three are dealt leftwards from the right edge, the other four rightwards from the left
  [552, 610, 668].forEach((x, i) => { const t1 = 19.96 + (2 - i) * 0.06, e = $("f" + i); T(e, mix(860, x, outE(P(t, t1, 0.42))), 138, 1.16); S(e, { opacity: t >= t1 ? 1 : 0, zIndex: 5 - i }); });
  const x2 = [34, 124, 214, 304];
  x2.forEach((x, j) => { const t1 = 20.46 + j * 0.075, e = $("f" + (3 + j)); T(e, mix(j ? x2[j - 1] + 10 : -140, x, outE(P(t, t1, 0.45))), 352, 1.16); S(e, { opacity: t >= t1 ? 1 : 0, zIndex: 9 - j }); });
}

/* ---------------------------------------------------- 9 · sky cards, 23.47–28.92 */
/* measured: nearly even, with the corners taken off */
const slide9 = (p) => 0.5 * p + 0.5 * p * p * (3 - 2 * p);
function scene9(t) {
  if (!show("s9", t >= 23.47 && t < 28.92)) return;
  const q = t - 23.47, pos = slide9(P(t, 24.53, 0.68)) + slide9(P(t, 25.82, 0.63)), ent = 100 * decay(t, 23.47, 0.16), z = inC(P(t, 28.5, 0.42));
  $("s9sky").style.transform = `translate(${-q * 4}px,${-12 - pos * 46 - q * 9}px) scale(${1.22 + q * 0.03 + 0.05 * z})`;
  const Y = (i) => 454 + (i - pos) * 1035 + ent;
  for (let i = 0; i < 3; i++) { const y = Y(i); vis($("gc" + i), y > -220 && y < 1120); $("gc" + i).style.top = y + "px"; }
  // the thread: it runs from the top of the frame to the card, and fainter below it
  const lead = [0, 1, 2].map(Y).find((y) => y > -200 && y < 1100) ?? 1080;
  const next = [0, 1, 2].map(Y).find((y) => y > 0) ?? 0;
  S($("vl"), { top: lead < 0 ? lead + 172 + "px" : "0px", height: Math.max(0, lead < 0 ? next - lead - 172 : lead) + "px" });
  S($("vl2"), { top: lead + 172 + "px", height: "1200px", opacity: 1 - P(t, 26.4, 0.5) });
  $("s9m").style.transform = `scale(${1 + 0.115 * z})`;
}

/* ------------------------------------------------- 10 · the canvas, 28.92–32.53 */
function scene10(t) {
  if (!show("s10", t >= 28.92 && t < 32.53)) return;
  const X0 = 818, e = decay(Math.max(28.99, t), 28.99, 0.2), out = inC(P(t, 32.05, 0.48)), sc = mix(1, 0.73, e) * mix(1, 0.68, out);
  W10.forEach((w) => { $("w_" + w[0]).style.transform = `translate(${(w[2] - 960) * (sc - 1)}px,${(w[3] - 540) * (sc - 1) + (20 + 0.1 * (w[2] - 960)) * e}px) rotate(${7.5 * e}deg) scale(${mix(1, 0.74, e) * mix(1, 0.7, out)})`; });
  const k = t < 30.08 ? 0 : t < 31.48 ? 1 : 2, W = [M.w1 + 10, M.w2 + 2, M.w3 + 10][k];
  S($("gv"), { left: X0 + W + "px", opacity: t < 29.3 ? 0.4 : 1 });
  $("clipL").style.width = X0 + "px"; S($("yr"), { top: "62px", left: X0 - 52 - M.yr + 168 * out + "px" });
  S($("clipR"), { left: X0 - (out > 0 ? 0 : 6) + "px", width: "1150px" });
  ["w1", "w2", "w3"].forEach((id, i) => vis($(id), i === k));
  $("w1").style.transform = "translate(6px,0px)"; S($("w2"), { top: "62px", transform: "translate(6px,0px)" }); S($("w3"), { top: "62px", transform: `translate(${(out > 0 ? 4 : 10) - 300 * out}px,0px)` });
  vis($("w1b"), k === 0 && t >= 29.1);
  vis($("selb"), k === 2); S($("selb"), { left: X0 + "px", width: W + "px" });
  const R = X0 + M.w2, at = (f) => X0 + M.w2 * f;
  const [px, py] = path(t, [[28.92, 1567, 500], [28.99, 1567, 500], [29.067, 1560, 628], [29.134, 1410, 642], [29.2, 1288, 636], [29.267, 1187, 632], [29.4, 1112, 632], [29.5, 1041, 628], [29.6, 985, 628], [29.7, 909, 630], [29.9, 884, 628], [30.0, 925, 628], [30.1, at(0.18), 628], [30.2, at(0.2), 630], [30.3, at(0.36), 632], [30.4, at(0.46), 632], [30.5, at(0.56), 632], [30.6, at(0.65), 632], [30.7, at(0.82), 630], [30.8, at(0.88), 630], [30.9, at(0.94), 630], [31.0, R - 8, 635], [31.1, R + 52, 628], [31.2, R + 78, 606], [31.3, R + 100, 576], [31.4, R + 118, 546], [31.5, 1720, 505], [31.6, 1684, 404], [31.7, 1632, 380], [31.8, 1576, 364], [31.867, 1526, 348], [31.93, 1475, 344], [32.07, 1425, 338], [32.2, 1340, 340], [32.5, 1250, 380]]);
  const ang = kf(t, [[28.95, 150], [29.05, 40], [29.15, -180], [29.6, -190], [29.85, -150], [29.98, -100], [30.2, -95], [30.9, -98], [31.1, -70], [31.35, -60], [32.5, -58]]);
  $("s10p").style.transform = `translate(${px}px,${py}px) rotate(${ang}deg) translate(-20px,-20px)`;
  const wave = P(t, 30.18, 0.08) * (1 - P(t, 30.92, 0.1));
  [...$("w2").children].forEach((c, i) => { const d = (px - 22 - (X0 + M.w2x[i])) / 66; c.style.transform = `translate(0px,${-31 * Math.exp(-d * d) * wave}px)`; });
}

/* ------------------------------------------------------ 11 · end card, 32.53–35.13 */
function scene11(t) {
  if (!show("s11", t >= 32.53)) return;
  const n = typedN(t, 32.2, 0.066, NAME.length), w = typedW(t, 32.17, 0.066, M.t11), x = 946 - w / 2;
  [...$("s11t").children].forEach((c, i) => (c.style.opacity = i < n ? 1 : 0));
  S($("s11t"), { left: x + "px", top: "474px" });
  S($("s11c"), { left: x + M.t11[n] + 9 + "px", top: "468px", width: "9px", height: "134px", opacity: t < 33.3 || (t - 33.3) % 0.5 >= 0.25 ? 1 : 0 });
  T($("s11l"), 946 - 72, 326); drawMark("mk11", t, 31.9, [32.6, 32.94, 34.1]);
}

window.DUR = DUR;
window.seek = (t) => { for (const f of [scene1, scene2, scene3, scene4, scene5, scene6, scene7, scene8, scene9, scene10, scene11, mascot, pointers2]) f(t); };
window.ready = (async () => {
  await Promise.all([300, 400, 500, 600, 700, 800].map((w) => document.fonts.load(`${w} 60px Inter`)));
  await document.fonts.ready;
  if (![...document.fonts].some((f) => f.family.replace(/"/g, "") === "Inter" && f.status === "loaded")) throw new Error("Inter did not load");
  await Promise.all(["art/sky-open.jpg", "art/sky-cards.jpg", "art/wallpaper.jpg"].map((s) => { const i = new Image(); i.src = s; return i.decode(); }));
  measure(); seek(0); return true;
})();
if (location.hash === "#play") ready.then(() => { const t0 = performance.now(); (function f() { const t = (performance.now() - t0) / 1000; seek(Math.min(t, DUR - 0.001)); if (t < DUR) requestAnimationFrame(f); })(); });
