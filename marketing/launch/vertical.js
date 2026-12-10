/* "Meet HireLens", recomposed for 1080×1920 (Reels, TikTok).
   Loaded after film.js. Same clock, same cuts, same easings; only the layout is new.
   Nothing that must be read sits under the apps' own buttons: words and faces keep to
   x 70–950 and y 210–1490 wherever they rest (the rail on the right starts near y 900). */
"use strict";
const VX = 540, VY = 850;

/* ---------------------------------------------------------------- markup that differs */
$("s1t").style.fontSize = "142px";
$("s1txt").insertAdjacentHTML("beforeend", `<div class=title id=s1a style="font-size:232px">Meet</div><div class=title id=s1b style="font-size:232px">HireLens</div>`);
const SUBV = [4, 4]; // words per line
SUB.forEach((_, i) => ($("sw" + i).style.fontSize = "68px"));
for (const id of ["w4a", "w4b", "w4c"]) $(id).style.transformOrigin = "0 0";
const EMPV = [
  [[150, 300], [132, 326]], [[352, 440], [330, 214]], [[140, 604], [112, 722]], [[322, 1206], [286, 1588]], [[150, 1376], [120, 1420]],
  [[930, 290], [944, 300]], [[730, 424], [720, 208]], [[940, 590], [970, 722]], [[758, 1214], [800, 1590]], [[930, 1384], [962, 1424]],
];
S($("s1emp"), { transformOrigin: `${VX}px ${VY}px` });
$("s1note").innerHTML = EMP_NOTE.join("<br>"); S($("s1note"), { width: "1080px", top: "1404px", fontSize: "31px", lineHeight: "42px" });
const NOTEV = ["Meet HireLens.", "Your CV, read against", " the job you want, so you", " know what is missing.", "It reads the whole job,", " so you can check your fit,", " improve any line, and", " track every application.", "And it shows you exactly", " what to do next.", "But HireLens doesn't", " just give you a score.", "Give it a job, and it", " shows you what to change,", " line by line.", "Practise your interviews", " out loud, before the", " real one.", "It checks every line,", " ranks every fix, and", " gives you feedback", " on every answer.", "Your CV. Your interview.", " Your next step.", "Meet HireLens."];
const HLV = [10, 11], NH = NOTEV.length * 46 + 118;
$("note").innerHTML = `<div class=hd>${LIGHTS(24, 23, 14, 30)}<div style="position:absolute;left:0;right:0;top:0;line-height:60px;text-align:center;font-size:21px;color:#B6B08A">notes</div></div>${HLV.map((_, i) => `<div class=hl id=vh${i}></div>`).join("")}${NOTEV.map((l, i) => `<div class=ln id=vn${i} style="top:${78 + i * 46}px">${l}</div>`).join("")}${HLV.map((k, i) => `<div class=ln id=vt${i} style="top:${78 + k * 46}px;color:#0B0D12;-webkit-text-stroke:.5px #0B0D12;overflow:hidden">${NOTEV[k]}</div>`).join("")}<div class=ln id=hlt style="visibility:hidden">x</div>`;
S($("note"), { left: VX - 216 + "px", top: VY - NH / 2 + "px", width: "432px", height: NH + "px" });
S($("s5c"), { transformOrigin: `${VX}px ${VY}px` });
S6.forEach((_, i) => ($("g" + i).style.fontSize = "66px"));
S7.forEach((_, i) => ($("h" + i).style.fontSize = "62px"));
const S7L = [4, 3, 3]; // words per line inside the ring
/* the coach panel, a size up */
S($("cA").parentNode, { left: "-70px", transformOrigin: "0 0", transform: "scale(1.2)" });
/* the desktop's bar and dock, narrower */
[...$("bar").querySelectorAll("span")].slice(3, 5).forEach((e) => e.remove());
const dockIn = $("dock").querySelector(".in"); [...dockIn.children].forEach((e, i) => { if ([4, 5, 9, 10, 11].includes(i)) e.remove(); });
/* scene 10: smaller type, its own widget places */
const K10 = 0.82, F10 = 172 * K10;
for (const id of ["yr", "w2", "w3"]) $(id).style.fontSize = F10 + "px";
$("w1t").setAttribute("font-size", F10); $("w1t").setAttribute("y", 208 * K10); $("w1t").setAttribute("letter-spacing", -3.3);
const X10 = 410, Y10 = 720, TOP10 = Y10 + 62 * K10, SEL10 = Y10 + 75 * K10;
const P10 = { cal: [206, 1150], tool: [166, 470], seg: [520, 372], sl: [776, 528], dd: [836, 660], mini: [566, 1176], sw: [560, 1040], tl: [800, 1500] };
W10.forEach((w) => S($("w_" + w[0]), { left: P10[w[0]][0] - w[4] / 2 + "px", top: P10[w[0]][1] - w[5] / 2 + "px" }));
const lines10 = [...$("gv").parentNode.children].filter((e) => e.id !== "gv");
[130, X10, 1000].forEach((x, i) => (lines10[i].style.left = x + "px"));
[SEL10, SEL10 + 133 * K10].forEach((y, i) => (lines10[3 + i].style.top = y + "px"));
S($("selb"), { top: SEL10 + "px", height: 133 * K10 + "px" });
for (const id of ["clipL", "clipR"]) S($(id), { top: Y10 + "px", height: 320 * K10 + "px" });

const MV = {};
const measureLandscape = measure;
measure = function () {
  measureLandscape();
  const w = (id) => $(id).getBoundingClientRect().width;
  MV.a = w("s1a"); MV.b = w("s1b"); MV.h = HLV.map((_, i) => w("vt" + i));
  const lines = (pre, per, gap) => { let k = 0; return per.map((n) => { const xs = []; let x = 0; for (let i = 0; i < n; i++, k++) { xs.push(x); x += w(pre + k) + gap; } return { xs, w: x - gap }; }); };
  MV.sub = lines("sw", SUBV, 16); MV.s7 = lines("h", S7L, 16);
  MV.q = [0, 1, 2].map((i) => w("q" + i));
  MV.q.forEach((x, i) => (MV.q[i] = x));
};

/* --------------------------------------------------------------------- 1 · the sky */
scene1 = function (t) {
  if (!show("s1", t < 3.6)) return;
  const close = t >= 1.5, s = 1 + 0.9 * Math.exp(-t / 0.25), up = -250 * inQ(P(t, 3.15, 0.45));
  const wideX = close ? 0 : -52 * inC(P(t, 1.2, 0.3)), slide = close ? 250 * decay(t, 1.5, 0.23) : 0;
  sky1(t);
  if (close) $("s1sky").style.transform = `translate(${slide * 0.6 + 24 + 50 * decay(t, 1.5, 0.55) - 6 * (t - 1.5)}px,${up * 0.8 - 40}px) scale(${1.34 + 0.03 * decay(t, 1.5, 0.6)})`;
  else T($("s1sky"), wideX * 0.55 - 7 * t, 0, 1.07 + 0.42 * Math.exp(-t / 0.28) + 0.014 * (1.5 - t));
  tiles1(t, close, (i) => EMPV[i][close ? 1 : 0], close ? `translate(${slide * 1.25}px,${up * 1.12}px)` : `translate(${wideX}px,0px) scale(${s})`, close ? 1.32 : 1.35);
  S($("s1note"), { top: (close ? 1404 : 992) + "px", transform: `translate(${close ? slide : wideX}px,${up}px)` });
  const n = typedN(t, 0.06, 0.068, NAME.length), w = typedW(t, 0, 0.068, M.t1), cx = VX - 10, tx = cx - w / 2;
  [...$("s1t").children].forEach((c, i) => (c.style.opacity = i < n ? 1 : 0));
  const on = t < 1.16 || (t >= 1.58 && t < 1.86) || (t >= 2.16 && t < 2.56) || (t >= 2.86 && t < 3.22) || t >= 3.53;
  vis($("s1t"), !close); vis($("s1a"), close); vis($("s1b"), close);
  if (!close) {
    $("s1txt").style.transform = `translate(${wideX}px,0px) translate(${VX}px,${VY}px) scale(${s}) translate(${-VX}px,${-VY}px)`;
    S($("s1t"), { left: tx + "px", top: "800px" });
    S($("s1c"), { left: (n ? tx + M.t1[n] + 10 : cx - 60) + "px", top: "793px", width: "14px", height: "164px", opacity: on ? 1 : 0 });
    T($("s1logo"), VX - 10 - 66, 616, 1.15);
  } else {
    $("s1txt").style.transform = `translate(${slide}px,${up}px)`;
    S($("s1a"), { left: VX - 8 - MV.a / 2 + "px", top: "640px" }); S($("s1b"), { left: VX - 12 - MV.b / 2 + "px", top: "846px" });
    S($("s1c"), { left: VX - 12 + MV.b / 2 + 12 + "px", top: "838px", width: "20px", height: "262px", opacity: on ? 1 : 0 });
    T($("s1logo"), VX - 10 - 66, 430, 1.9);
  }
  drawMark("mk1", t, 0.36, [0.74, 1.12, 2.55, 2.95]);
  let k = 0;
  MV.sub.forEach((l, r) => l.xs.forEach((x) => { const p = outC(P(t, SUB_T[k], 0.2)); S($("sw" + k), { opacity: close ? p : 0, transform: `translate(${VX - l.w / 2 + x + slide + 42 * (1 - p)}px,${1206 + r * 84 + up}px)` }); k++; }));
  // pointer and its name tag
  const X = t < 1.5 ? kf(t, [[1.2, 1110], [1.3, 1070], [1.49, 1020]]) : 720 + 400 * Math.exp(-(t - 2) / 0.18), Y = t < 1.5 ? 1500 : Math.min(992 + 220 * Math.exp(-(t - 2) / 0.15), 1500);
  const ang = t < 1.5 ? 0 : t < 2 ? -180 : -180 * Math.exp(-(t - 2) / 0.11);
  vis($("s1p"), (t > 1.2 && t < 1.5) || t >= 1.8);
  $("s1p").style.transform = `translate(${X}px,${Y + up}px) rotate(${ang + 8}deg)` + (t < 1.5 ? " scale(.8)" : " scale(1.25)") + " translate(-25px,-25px)";
  const tp = outE(P(t, 2.16, 0.62)), tx2 = 60 * decay(t, 2.14, 0.12), to = t > 2.14 ? 1 : 0, tagX = 950 - M.tag - 48;
  S($("s1tag"), { left: tagX + "px", top: "1068px", width: 30 + (M.tag + 18) * tp + "px", opacity: to, transform: `translate(${tx2}px,${up}px)` });
  S($("s1tt"), { left: tagX + 23 + "px", top: "1068px", opacity: to, transform: `translate(${tx2}px,${up}px)` });
  const L = $("s1tt").children;
  for (let i = M.kao; i < L.length; i++) { const q = outC(P(t, 2.16 + (i - M.kao) * 0.045, 0.3)); S(L[i], { transform: `translate(0px,${-22 * (1 - q)}px) rotate(${-50 * (1 - q)}deg)`, opacity: q }); }
};

/* ------------------------------------------------------------ the mascot and pointers */
const KM = 1.3, MY = 880; // scene 2: how big, and where the pill sits
const vpt = ([x, y]) => [VX + (x - 960) * KM, MY + (y - 600) * KM];
mascot = function (t) {
  if (!show("mascot", t >= 3.6 && t < 12.88)) return;
  let y = MY, s = KM;
  if (t < 5.35) y += 330 * decay(t, 3.6, 0.15);
  else if (t < 8.23) { const p = 1 - Math.exp(-(t - 5.35) / 0.14); s = mix(KM, 0.84, p); y += 20 * p - 250 * inQ(P(t, 7.75, 0.48)); }
  else { s = 0.84; y = 428 + 180 * decay(t, 8.23, 0.1); }
  $("mascot").style.transform = `translate(0px,${y - 600}px) scale(${s})`;
  const pw = 668 - 608 * Math.exp(-Math.max(0, t - 3.6) / 0.13);
  S($("pill"), { width: pw + "px", left: -pw / 2 + "px" });
  const blink = BLINKS.some(([a, b]) => t >= a && t < b);
  $("eo").style.opacity = blink ? 0 : 1; $("ec").style.opacity = blink ? 1 : 0;
  let lx = 0, ly = 0;
  if (t < 5.6) { const [px, py] = path(t, PTR2), a = outC(P(t, 4.2, 0.3)) * (1 - P(t, 5.3, 0.15)); lx = clamp((px - 960) / 22, -20, 20) * a; ly = clamp((py - 486) / 20, -12, 12) * a; }
  else if (t > 8.5) { const p = outC(P(t, t < 10.6 ? 8.5 : t < 11.88 ? 10.6 : 11.9, 0.25)); lx = mix(t < 10.6 ? 0 : t < 11.88 ? -12 : 12, t >= 10.6 && t < 11.88 ? 12 : -12, p); ly = 15; }
  $("eyes").style.transform = `translate(${lx}px,${ly}px)`;
};
pointers2 = function (t) {
  const on = t > 4.15 && t < 5.9; for (const id of ["p2a", "p2b", "ripple"]) show(id, on); if (!on) return;
  const [x, y] = vpt(path(t, PTR2)), [bx, by] = vpt(path(t - 0.045, PTR2)), [cx, cy] = vpt(path(t - 0.1, PTR2)), v = Math.hypot(bx - cx, by - cy) / KM;
  const a = v > 40 ? (Math.atan2(by - cy, bx - cx) * 180) / Math.PI : 0;
  $("p2a").style.transform = `translate(${x}px,${y}px) scale(${(t > 5.3 && t < 5.38 ? 0.86 : 1) * 1.5})`;
  $("p2b").style.transform = `translate(${bx + 100}px,${by + 66}px) rotate(${a * clamp((v - 40) / 90)}deg) scale(1.4) translate(-17px,-17px)`;
  $("ripple").innerHTML = t < 5.4 ? `<svg width=480 height=480 viewBox="-180 -180 360 360">${[0, 1, 2].map((i) => { const p = (t * 1.5 + i / 3) % 1; return `<circle r=${40 + 130 * p} fill=none stroke="#0356EB" stroke-opacity="${0.1 * (1 - p)}" stroke-width=3 />`; }).join("")}</svg>` : "";
  $("ripple").style.transform = `translate(${bx + 100 - 240}px,${by + 66 - 240}px)`;
};

/* ------------------------------------------------------------------- 3 · the desktop */
scene3 = function (t) {
  if (!show("s3", t >= 5.33 && t < 8.23)) return;
  const r = kf(t, [[5.33, 0], [5.383, 270], [5.45, 470], [5.517, 900], [5.583, 1260]]), cy = MY - 80, open = t >= 5.583, out = -250 * inQ(P(t, 7.75, 0.48));
  $("desk").style.clipPath = open ? "none" : `circle(${r}px at ${VX}px ${cy}px)`;
  vis($("s3bg"), !open);
  const hue = kf(t, [[6.76, 0], [6.95, 34], [7.1, 178], [7.25, 80], [7.35, 58], [7.5, 190], [7.65, 70], [7.78, 36], [7.92, 0]]);
  const sat = kf(t, [[6.76, 1], [7.1, 0.72], [7.35, 0.72], [7.55, 0.5], [7.75, 0.45], [7.92, 1]]), bri = kf(t, [[6.76, 1], [7.1, 1.28], [7.35, 1.15], [7.55, 1.4], [7.75, 1.12], [7.92, 1]]);
  S($("dwall"), { filter: hue ? `hue-rotate(${hue}deg) saturate(${sat}) brightness(${bri})` : "none", transform: `translate(0px,${out * 0.3}px) scale(${mix(1.5, 1.1, outC(P(t, 5.36, 0.4)))})` });
  S($("bar"), { opacity: P(t, 5.5, 0.1), transform: `translate(0px,${out}px)` });
  const win = (id, x, y, t0, k) => { const p = outC(P(t, t0, 0.38)); S($(id), { opacity: p, transform: `translate(${x + 14 * (1 - p)}px,${y + 26 * (1 - p) + out}px) scale(${k * mix(0.975, 1, p)})` }); };
  win("dL", -46, 130, 5.45, 0.82); win("dR", 300, 968, 5.56, 0.9); win("dB", -40, 1560, 5.66, 0.82);
  playX($("wR"), t - 5.75); playF($("wL"), t - 5.6); playB($("wB"), -1, false);
  const c = dockIn.children.length, p = outE(P(t, 5.48, 0.5)), full = c * 72 + (c - 1) * 16 + 44, w = mix(24, full, p), h = mix(20, 98, outE(P(t, 5.48, 0.28)));
  S($("dock"), { left: VX - w / 2 + "px", width: w + "px", height: h + "px", top: 1650 - h / 2 + "px", borderRadius: Math.min(30, h / 2) + "px", opacity: t > 5.48 ? 1 : 0, transform: `translate(0px,${out * 0.6}px)` });
  vis($("rim"), !open);
  if (!open) S($("rim"), { left: VX - r + "px", top: cy - r + "px", width: 2 * r + "px", height: 2 * r + "px", boxShadow: `inset 0 0 ${r * 0.1}px ${r * 0.03}px rgba(2,48,160,.55), inset ${r * 0.05}px ${r * 0.07}px ${r * 0.09}px rgba(255,255,255,.75), inset 0 0 0 3px rgba(255,255,255,.35)`, background: "radial-gradient(circle at 32% 20%,rgba(255,255,255,.5) 0,rgba(255,255,255,0) 34%),radial-gradient(circle at 78% 88%,rgba(255,255,255,.35) 0,rgba(255,255,255,0) 18%)" });
};

/* ------------------------------------------- 4 · question above, window underneath it */
scene4 = function (t) {
  if (!show("s4", t >= 8.23 && t < 12.88)) return;
  const k = t < CUT4[1] ? 0 : t < CUT4[2] ? 1 : 2, t0 = CUT4[k], q = t - t0, WK = 1, wx = VX - 430, wy = 758, BK = 1.26;
  const off = 260 * decay(t, t0, 0.115), xs = [10.18, 11.6, 12.62][k], out = -[92, 40, 60][k] * inQ(P(t, xs, CUT4[k + 1] - xs)), y = wy + off + out;
  $("s4").style.backgroundPosition = `0 ${(off * 0.4 + out * 0.4).toFixed(1)}px`;
  ["w4a", "w4b", "w4c"].forEach((id, i) => { vis($(id), i === k); if (i === k) T($(id), wx, y, WK); });
  const qt = [0.5, 0, 0][k], at = [0.58, 0.07, 0.1][k], bx = k === 1 ? 976 - MV.q[k] * BK : 76;
  for (let i = 0; i < 3; i++) { vis($("q" + i), i === k && q >= qt && t < CUT4[k + 1] - 0.05); vis($("a" + i), i === k && q >= at); }
  const p = outC(P(q, qt, 0.2)), ap = back(P(q, at, 0.24)), by = off * 0.7 + out;
  S($("q" + k), { left: bx + "px", top: "540px", transformOrigin: "0 0", clipPath: `inset(-12px ${100 - 115 * p}% -20px -12px)`, transform: `translate(0px,${by}px) scale(${BK})` });
  S($("a" + k), { left: bx + "px", top: "648px", transformOrigin: "10px 60px", transform: `translate(0px,${by}px) scale(${mix(0.6, 1, ap) * BK})`, opacity: P(q, at, 0.06) });
  let px, py, lab = "", rip = false;
  if (k === 0) {
    playX($("wa"), q - 0.15); rip = q > 0.6; lab = q < 0.6 ? "" : q < 1.16 ? "Python: partly shown" : "AWS: worth 2 points";
    [px, py] = path(q, [[0.2, 430, 640], [0.5, 420, 470], [0.75, 400, 408], [1.02, 404, 414], [1.3, 320, 676], [2.35, 324, 680]]);
  } else if (k === 1) {
    playF($("wb"), q + 0.22);
    [px, py] = path(q, [[-0.1, 56, 298], [0, 160, 296], [0.1, 340, 298], [0.36, 556, 294], [0.42, 70, 350], [0.6, 332, 348], [0.85, 380, 372], [1.3, 400, 380]]);
  } else {
    const zoom = q >= 0.52; playB($("wc"), q + 0.05, false);
    if (zoom) $("wc").querySelector(".bd").style.transform = "translate(-470px,-190px) scale(1.58)";
    [px, py] = zoom ? path(q, [[0.52, 246, 420], [0.75, 256, 408], [1, 258, 406]]) : path(q, [[0, 640, 620], [0.3, 462, 440], [0.52, 446, 404]]);
  }
  const vx = wx + px * WK, vy = y + py * WK;
  T($("s4p"), vx, vy, 1.25); $("s4b").style.transform = `translate(${vx + 56}px,${vy + 44}px) scale(1.2) translate(-15px,-15px)`; vis($("s4b"), k !== 2 || q < 0.52);
  $("s4l").textContent = lab; vis($("s4l"), !!lab); T($("s4l"), vx - 30, vy - 78, 1.2); $("s4l").style.transformOrigin = "0 0";
  $("s4r").innerHTML = rip ? `<svg width=216 height=216 viewBox="-90 -90 180 180">${[0, 1, 2].map((i) => `<circle r=${26 + i * 16 + 6 * Math.sin(q * 7 + i)} fill=none stroke="#0A78FF" stroke-opacity="${0.5 - i * 0.14}" stroke-width=2.5 />`).join("")}</svg>` : "";
  T($("s4r"), vx - 103, vy - 101);
};

/* ---------------------------------------------------------------------- 5 · the note */
scene5 = function (t) {
  if (!show("s5", t >= 12.88 && t < 16.05)) return;
  const big = t < 14.0, dy = big ? 230 * decay(t, 12.88, 0.2) : 0, a = inC(P(t, 13.66, 0.34)), B = 2.5, R = 1.1;
  const s = big ? B * (1 + 0.035 * a) : R * (1 + 0.07 * decay(t, 14.0, 0.15)), blur = big ? 7 * inC(P(t, 13.76, 0.24)) : 7 * decay(t, 14.0, 0.06);
  const ox = big ? -16 * a : 18 * decay(t, 14.0, 0.2) - 150 * inQ(P(t, 15.4, 0.65)), cy = big ? (NH / 2 - (78 + (HLV[0] + 1) * 46)) * B : 0;
  S($("s5c"), { transform: `translate(${ox}px,${dy + cy}px) scale(${s})`, filter: blur > 0.3 ? `blur(${blur}px)` : "none" });
  $("s5").style.backgroundPosition = `${ox * 0.5}px ${dy * 0.4}px`;
  $("note").style.boxShadow = big ? "none" : "";
  const p = kf(t, [[12.95, 0], [13.15, 0.015], [13.3, 0.085], [13.5, 0.2], [13.6, 0.31], [13.9, 0.48], [14.1, 0.66], [14.4, 0.79], [14.7, 0.9], [15.1, 0.975], [15.25, 1]]);
  const sum = MV.h[0] + MV.h[1], done = p * sum;
  HLV.forEach((k, i) => {
    const w = clamp(done - (i ? MV.h[0] : 0), 0, MV.h[i]), f = w / MV.h[i];
    S($("vh" + i), { left: "25px", top: 78 + k * 46 + 2 + "px", height: "43px", width: (i ? w > 0 : t > 12.95) ? mix(5, MV.h[i] + 20, f) + "px" : "0px" });
    $("vt" + i).style.width = w + "px"; $("vn" + k).style.clipPath = `inset(0 0 0 ${w}px)`;
  });
};

/* ------------------------------------------------------------ 6 · the dots; 7 · the ring */
scene6 = function (t) {
  if (!show("s6", t >= 16.05 && t < 17.05)) return;
  const q = t - 16.05, m = M.s6;
  $("s6d").style.transform = `translate(${VX - 960}px,${VY - 540}px) scale(${0.88 * (1 + 0.022 * q + 0.055 * inC(P(q, 0.82, 0.18)))},${1.25 * (1 + 0.022 * q + 0.055 * inC(P(q, 0.82, 0.18)))})`;
  DOTS16.forEach((d, i) => { const t0 = d.k * 0.045 + (d.row ? 0.06 : 0), p = outE(P(q, t0, 0.55)); S($("d6" + i), { left: (d.row ? d.x : mix(d.sx, d.x, p)) + "px", top: (d.row ? mix(d.sy, d.y, p) : d.y) + "px", opacity: q >= t0 ? 1 : 0, transform: `scale(1.3,${(1.3 * 0.88) / 1.25})` }); });
  let shown = 0; S6.forEach((_, i) => (shown += ((i + 1 < 4 ? m[0][i + 1] : m[1]) - m[0][i]) * outC(P(q, S6_T[i], 0.22))));
  S6.forEach((_, i) => { const p = outC(P(q, S6_T[i], 0.2)); S($("g" + i), { top: VY - 512 - 26 + "px", opacity: p, left: VX - shown / 2 + m[0][i] + 30 * (1 - p) + "px" }); });
};
scene7 = function (t) {
  if (!show("s7", t >= 17.05 && t < 19.77)) return;
  const q = t - 17.05, R = 440 - 98 * decay(t, 17.05, 0.16), u = Math.max(0, q - 0.35), rot = u < 1 ? 24 * u * u : 48 * (u - 0.5);
  for (let i = 0; i < 16; i++) { const a = ((i * 22.5 - 90 + rot) * Math.PI) / 180; S($("r" + i), { left: VX + R * Math.cos(a) + "px", top: VY + R * Math.sin(a) + "px", transform: "scale(1.25)", opacity: q >= Math.floor(R_ORD.indexOf(i) / 4) * 0.066 ? 1 : 0 }); }
  let k = 0;
  MV.s7.forEach((l, r) => l.xs.forEach((x) => { const p = outC(P(q, S7_T[k], 0.26)); S($("h" + k), { opacity: p, top: VY - 516 - 24 + (r - 1) * 82 + "px", left: VX - l.w / 2 + x + 22 * (1 - p) + "px" }); k++; }));
};

/* ---------------------------------------------------------- 8 · one panel over the other */
scene8 = function (t) {
  if (!show("s8", t >= 19.77 && t < 23.47)) return;
  T($("pl"), 265 * decay(t, 19.77, 0.16), -470 * inQ(P(t, 22.8, 0.67)));
  T($("pr"), t < 19.83 ? 1200 : 420 * decay(t, 19.83, 0.135), -385 * inQ(P(t, 22.85, 0.64)));
  const tech = (t >= 21.45 && t < 22.2) || t >= 22.65; vis($("cA"), !tech); vis($("cB"), tech);
  const [px, py] = path(t, [[19.8, 600, 470], [20.6, 660, 420], [21.1, 560, 360], [21.4, 716, 290], [21.8, 730, 306], [22.1, 330, 300], [22.4, 350, 330], [22.62, 720, 296], [23, 520, 530], [23.3, 506, 540]]);
  T($("s8p"), px, py, 1.2);
  document.querySelectorAll("#cB .qrow").forEach((e, i) => (e.style.boxShadow = t >= 23.05 && i === 1 ? "0 0 0 3px #0356EB" : ""));
  T($("t1"), 46 + 34 * decay(t, 19.83, 0.2), 62);
  const a = outE(P(t, 20.28, 0.5)), b = outE(P(t, 20.53, 0.55));
  T($("t2"), 826 - M.pt2 + 90 * (1 - a), 252); $("t2").style.opacity = t >= 20.28 ? 1 : 0;
  T($("t3"), 46 + 92 * (1 - b), 442); $("t3").style.opacity = t >= 20.53 ? 1 : 0;
  [566, 638, 710].forEach((x, i) => { const t1 = 19.96 + (2 - i) * 0.06, e = $("f" + i); T(e, mix(920, x, outE(P(t, t1, 0.42))), 52, 1.16); S(e, { opacity: t >= t1 ? 1 : 0, zIndex: 5 - i }); });
  const x2 = [26, 130, 234, 338];
  x2.forEach((x, j) => { const t1 = 20.46 + j * 0.075, e = $("f" + (3 + j)); T(e, mix(j ? x2[j - 1] + 10 : -140, x, outE(P(t, t1, 0.45))), 242, 1.16); S(e, { opacity: t >= t1 ? 1 : 0, zIndex: 9 - j }); });
};

/* ------------------------------------------------------------------- 9 · the sky cards */
scene9 = function (t) {
  if (!show("s9", t >= 23.47 && t < 28.92)) return;
  const q = t - 23.47, pos = slide9(P(t, 24.53, 0.68)) + slide9(P(t, 25.82, 0.63)), ent = 150 * decay(t, 23.47, 0.16), z = inC(P(t, 28.5, 0.42));
  $("s9sky").style.transform = `translate(${-q * 3}px,${-104 - pos * 64 - q * 10}px) scale(${1.2 + q * 0.026 + 0.05 * z})`;
  const Y = (i) => 780 + (i - pos) * 1420 + ent;
  for (let i = 0; i < 3; i++) { const y = Y(i); vis($("gc" + i), y > -260 && y < 1960); $("gc" + i).style.top = y + "px"; }
  const lead = [0, 1, 2].map(Y).find((y) => y > -240 && y < 1920) ?? 1920, next = [0, 1, 2].map(Y).find((y) => y > 0) ?? 0;
  S($("vl"), { top: lead < 0 ? lead + 196 + "px" : "0px", height: Math.max(0, lead < 0 ? next - lead - 196 : lead) + "px" });
  S($("vl2"), { top: lead + 196 + "px", height: "2100px", opacity: 1 - P(t, 26.4, 0.5) });
  $("s9m").style.transform = `scale(${1 + 0.1 * z})`;
};

/* ------------------------------------------------------------------- 10 · the canvas */
scene10 = function (t) {
  if (!show("s10", t >= 28.92 && t < 32.53)) return;
  const X0 = X10, e = decay(Math.max(28.99, t), 28.99, 0.2), out = inC(P(t, 32.05, 0.48)), sc = mix(1, 0.73, e) * mix(1, 0.68, out);
  W10.forEach((w) => { const [x, y] = P10[w[0]]; $("w_" + w[0]).style.transform = `translate(${(x - VX) * (sc - 1)}px,${(y - VY) * (sc - 1) + (20 + 0.1 * (x - VX)) * e}px) rotate(${7.5 * e}deg) scale(${mix(1, 0.74, e) * mix(1, 0.7, out)})`; });
  const k = t < 30.08 ? 0 : t < 31.48 ? 1 : 2, W = [M.w1 + 10, M.w2 + 2, M.w3 + 10][k];
  S($("gv"), { left: X0 + W + "px", opacity: t < 29.3 ? 0.4 : 1 });
  const top = TOP10 - Y10 + "px";
  $("clipL").style.width = X0 + "px"; S($("yr"), { top, left: X0 - 42 - M.yr + 138 * out + "px" });
  S($("clipR"), { left: X0 - (out > 0 ? 0 : 6) + "px", width: "700px" });
  ["w1", "w2", "w3"].forEach((id, i) => vis($(id), i === k));
  $("w1").style.transform = "translate(6px,0px)"; S($("w2"), { top, transform: "translate(6px,0px)" }); S($("w3"), { top, transform: `translate(${(out > 0 ? 4 : 10) - 246 * out}px,0px)` });
  vis($("w1b"), k === 0 && t >= 29.1);
  vis($("selb"), k === 2); S($("selb"), { left: X0 + "px", width: W + "px" });
  // the same pointer path, re-hung on this layout's word
  const R = X0 + M.w2, at = (f) => X0 + M.w2 * f, yB = SEL10 + 133 * K10, m = (tt, x, y) => [tt, Math.min(1040, X0 + (x - 818) * 0.66), yB + (y - 588) * 0.86], n = (tt, x, y) => [tt, x, yB + (y - 588) * 0.86];
  const [px, py] = path(t, [m(28.92, 1567, 500), m(28.99, 1567, 500), m(29.067, 1560, 628), m(29.134, 1410, 642), m(29.2, 1288, 636), m(29.267, 1187, 632), m(29.4, 1112, 632), m(29.5, 1041, 628), m(29.6, 985, 628), m(29.7, 909, 630), m(29.9, 884, 628), m(30.0, 925, 628), n(30.1, at(0.18), 628), n(30.2, at(0.2), 630), n(30.3, at(0.36), 632), n(30.4, at(0.46), 632), n(30.5, at(0.56), 632), n(30.6, at(0.65), 632), n(30.7, at(0.82), 630), n(30.8, at(0.88), 630), n(30.9, at(0.94), 630), n(31.0, R - 8, 635), n(31.1, R + 22, 628), n(31.2, R + 42, 606), n(31.3, R + 56, 576), n(31.4, R + 70, 546), m(31.5, 1680, 505), m(31.6, 1650, 404), m(31.7, 1612, 380), m(31.8, 1566, 364), m(31.867, 1526, 348), m(31.93, 1475, 344), m(32.07, 1425, 338), m(32.2, 1340, 340), m(32.5, 1250, 380)]);
  const ang = kf(t, [[28.95, 150], [29.05, 40], [29.15, -180], [29.6, -190], [29.85, -150], [29.98, -100], [30.2, -95], [30.9, -98], [31.1, -70], [31.35, -60], [32.5, -58]]);
  $("s10p").style.transform = `translate(${px}px,${py}px) rotate(${ang}deg) scale(1.15) translate(-20px,-20px)`;
  const wave = P(t, 30.18, 0.08) * (1 - P(t, 30.92, 0.1));
  [...$("w2").children].forEach((c, i) => { const d = (px - 18 - (X0 + M.w2x[i])) / 54; c.style.transform = `translate(0px,${-28 * Math.exp(-d * d) * wave}px)`; });
};

/* ------------------------------------------------------------------ 11 · the end card */
scene11 = function (t) {
  if (!show("s11", t >= 32.53)) return;
  const K = 1.12, n = typedN(t, 32.2, 0.066, NAME.length), w = typedW(t, 32.17, 0.066, M.t11) * K, x = VX - 10 - w / 2;
  [...$("s11t").children].forEach((c, i) => (c.style.opacity = i < n ? 1 : 0));
  S($("s11t"), { left: x + "px", top: "800px", transformOrigin: "0 0", transform: `scale(${K})` });
  S($("s11c"), { left: x + M.t11[n] * K + 10 + "px", top: "792px", width: "10px", height: "156px", opacity: t < 33.3 || (t - 33.3) % 0.5 >= 0.25 ? 1 : 0 });
  T($("s11l"), VX - 10 - 66, 628, 1.15); drawMark("mk11", t, 31.9, [32.6, 32.94, 34.1]);
};

/* its own pictures must be decoded before the first frame is taken */
window.ready = window.ready.then(() => Promise.all(["art/sky-open-v.jpg", "art/sky-cards-v.jpg", "art/wallpaper-v.jpg"].map((s) => { const i = new Image(); i.src = s; return i.decode(); }))).then(() => true);
