#!/usr/bin/env node
/**
 * Render the social carousels and video covers to PNG.
 *
 *   node marketing/render.mjs                  everything
 *   node marketing/render.mjs cv-points        one carousel (any slugs, space-separated)
 *   node marketing/render.mjs covers profile   just the video covers / profile picture
 *
 * Output (marketing/out/):
 *   instagram/<slug>/01.png …   1080×1350, 4:5, the Instagram feed size
 *   tiktok/<slug>/01.png …      1080×1920, 9:16, with TikTok's UI kept clear
 *   overview/<slug>.png         every slide of a carousel on one sheet
 *   video-covers/NN-<slug>.png  1080×1920 first frames for the faceless videos
 *   profile-picture.png         1080×1080, the mark on the logo blue
 *
 * The words live in content.mjs. The mark is read from
 * src/components/brand/logo.tsx, so the posts always draw the app's logo.
 *
 * Needs the internet for Inter (Google Fonts) and Microsoft Edge; set
 * EDGE_PATH to use another Chromium. It refuses to save anything if Inter
 * did not load, because a slide set in the fallback font looks cheap.
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CAROUSELS, STYLE, VIDEO_COVERS } from "./content.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const OUT = path.join(HERE, "out");
const EDGE = process.env.EDGE_PATH ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PROFILE = path.join(os.tmpdir(), "hirelens-marketing-profile");
const HTML_DIR = path.join(os.tmpdir(), "hirelens-marketing-html");
const PORT = 9341;

/*
 * Padding is top, right, bottom, left. TikTok lays its own UI over the
 * picture: the For You tabs across the top, the like/comment/share rail down
 * the right, the caption and sound across the bottom. Nothing goes there.
 */
const FORMATS = {
  instagram: { w: 1080, h: 1350, pad: [80, 84, 80, 84] },
  tiktok: { w: 1080, h: 1920, pad: [210, 150, 430, 84] },
};

const TINTS = {
  pink: ["hsl(336 80% 93%)", "hsl(336 60% 34%)"],
  mint: ["hsl(148 52% 90%)", "hsl(152 55% 24%)"],
  sky: ["hsl(206 90% 92%)", "hsl(210 70% 30%)"],
  lavender: ["hsl(258 78% 93%)", "hsl(258 45% 36%)"],
  peach: ["hsl(28 95% 91%)", "hsl(24 65% 32%)"],
  lime: ["hsl(84 62% 90%)", "hsl(92 50% 24%)"],
};

/* Crops of the real app screens (public/screens, 780×1688), chosen to leave
   out the demo data's third-party company logos. */
const SHOTS = {
  analysis: { file: "public/screens/phone-analysis.png", x: 40, y: 525, w: 700, h: 450, iw: 780 },
  interview: { file: "public/screens/phone-interview.png", x: 40, y: 430, w: 700, h: 545, iw: 780 },
};

const LOGO = [
  ...fs.readFileSync(path.join(ROOT, "src/components/brand/logo.tsx"), "utf8").matchAll(/"(M[0-9.LZ ]+)"/g),
].map((m) => m[1]);
if (LOGO.length !== 3) throw new Error(`Expected the logo's 3 paths in logo.tsx, found ${LOGO.length}.`);
const mark = () => `<svg class="mark" viewBox="0 0 64 64" fill="currentColor">${LOGO.map((d) => `<path d="${d}"/>`).join("")}</svg>`;

/* ------------------------------------------------------------------ */
/* Markup                                                              */
/* ------------------------------------------------------------------ */

const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/* Company names never break across lines ("Goldman / Sachs" reads as two words). */
const fmt = (s = "") =>
  esc(s)
    .replace(/Goldman Sachs/g, "Goldman&nbsp;Sachs")
    .replace(/J\.P\. Morgan/g, "J.P.&nbsp;Morgan")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/__(.+?)__/g, '<span class="hl">$1</span>');

const svg = (d, w = 2.6) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const ICON = {
  check: svg("M5 12.5l4.5 4.5L19 7.5", 3),
  cross: svg("M7 7l10 10M17 7L7 17", 3),
  arrow: svg("M5 12h14M13 6l6 6-6 6"),
  down: svg("M12 5v14M6 13l6 6 6-6"),
};

const LABELS = { bad: "Instead of", good: "Write", do: "Do this" };
const example = (e, big = false) => `
  <div class="ex ${e.tone}${big ? " big" : ""}${e.strike ? " strike" : ""}">
    <div class="lab"><i>${e.tone === "bad" ? ICON.cross : ICON.check}</i>${esc(e.label ?? LABELS[e.tone])}</div>
    <div class="txt">${e.strike ? `<span class="s">${fmt(e.text)}</span>` : fmt(e.text)}</div>
  </div>`;

/* [placeholders] in an email template, shown as fill-in chips. */
const ph = (s) => fmt(s).replace(/\[([^\]]+)\]/g, '<span class="ph">$1</span>');

/* A line on a paper card: [[text]] gets a highlighter stroke, {{text|n}} a numbered flag. */
const docLine = (s) =>
  fmt(s)
    .replace(/\[\[(.+?)\]\]/g, '<span class="hlm">$1</span>')
    /* The number stays on the line with the flag's last word, never alone below it. */
    .replace(/\{\{(.+?)\|(\d+)\}\}/g, (_, text, n) => {
      const cut = text.lastIndexOf(" ");
      return `<span class="flag">${text.slice(0, cut + 1)}<span class="nw">${text.slice(cut + 1)}<sup>${n}</sup></span></span>`;
    });

/* Two blocks, not one with a <br>: Chromium only balances a block of up to
   six lines, and a long cover overran that and left one word on the last. */
const display = (grey, ink) => `<h1 class="display"><span class="a">${fmt(grey)}</span><span class="b"><span class="m">${fmt(ink)}</span></span></h1>`;

function shot(name) {
  const s = SHOTS[name];
  const url = pathToFileURL(path.join(ROOT, s.file)).href;
  return `<div class="shot" style="aspect-ratio:${s.w}/${s.h}"><img src="${url}" style="width:${(s.iw / s.w) * 100}%;left:${(-s.x / s.w) * 100}%;top:${(-s.y / s.h) * 100}%"></div>`;
}

const BUILD = {
  cover: (s) => ({
    cls: "cover",
    inner: `<div class="eyebrow">${esc(s.eyebrow)}</div>${display(s.grey, s.ink)}${s.sub ? `<p class="sub">${fmt(s.sub)}</p>` : ""}`,
    foot: `<span></span><div class="swipe">Swipe ${ICON.arrow}</div>`,
  }),
  statement: (s) => ({ cls: "statement", inner: display(s.grey, s.ink) + (s.stamp ? `<div class="stamp">${esc(s.stamp)}</div>` : "") }),
  point: (s) => ({
    cls: s.examples ? "point" : "point solo",
    inner: `${s.n ? `<div class="badge">${s.n}</div>` : s.kicker ? `<div class="kicker">${esc(s.kicker)}</div>` : ""}
      <h2>${fmt(s.title)}</h2>
      ${s.body ? `<p class="lead">${fmt(s.body)}</p>` : ""}
      ${s.examples ? `<div class="examples">${s.examples.map((e) => example(e)).join("")}</div>` : ""}`,
  }),
  checklist: (s) => ({
    cls: "checklist",
    inner: `<h2>${fmt(s.title)}</h2><ul class="checks">${s.items.map((t) => `<li><i>${ICON.check}</i><span>${fmt(t)}</span></li>`).join("")}</ul>`,
  }),
  bars: (s) => {
    const max = Math.max(...s.bars.map((b) => b.value));
    return {
      cls: "bars-slide",
      inner: `<h2>${fmt(s.title)}</h2><div class="bars">${s.bars
        .map(
          (b) => `<div class="bar${b.highlight ? " hl-row" : ""}"><div class="row"><span>${esc(b.label)}</span><span class="val">${b.value}%</span></div><div class="track"><div class="fill" style="width:${(b.value / max) * 100}%"></div></div></div>`,
        )
        .join("")}</div>`,
    };
  },
  states: (s) => ({
    cls: "states-slide",
    inner: `<h2>${fmt(s.title)}</h2><div class="states">${s.rows
      .map(
        (r) => `<div class="state ${r.tone}"><div class="lbl"><span class="dot"></span>${esc(r.label)}</div><div class="exq">${esc(r.example)}</div><div class="cr"><span>${esc(r.creditLabel)}</span><div class="meter"><span style="width:${r.credit * 100}%"></span></div></div></div>`,
      )
      .join("")}</div>`,
  }),
  flow: (s) => ({
    cls: "flow-slide",
    inner: `<h2>${fmt(s.title)}</h2><div class="flow">${s.steps
      .map((st, i) => `<div class="step"><div class="no">${i + 1}</div><div><h3>${fmt(st.title)}</h3><p>${fmt(st.body)}</p></div></div>`)
      .join("")}</div>`,
  }),
  question: (s, slides) => ({
    cls: "question",
    inner: `<div class="kicker">Question ${s.n} of ${slides.filter((x) => x.type === "question").length}</div>
      <h2 class="q">${fmt(s.q)}</h2>
      <div class="checking"><div class="small-lab">What they’re checking</div><p>${fmt(s.checking)}</p></div>
      <div class="examples">${example({ tone: "do", label: "How to answer", text: s.answer })}</div>`,
  }),
  formula: (s) => ({
    cls: "formula",
    inner: `<h2>${fmt(s.title)}</h2>
      <div class="parts">${s.parts
        .map((p, i) => `${i ? '<div class="plus">+</div>' : ""}<div class="part"><span class="plab">${esc(p.label)}</span><span class="pex">${esc(p.example)}</span></div>`)
        .join("")}</div>
      <div class="sum"><div class="small-lab">Together</div><p>“${esc(s.parts.map((p) => p.example).join(" "))}.”</p></div>`,
  }),
  rewrite: (s) => {
    const kicker = s.kicker ?? (s.of ? `Rewrite ${s.n} of ${s.of}` : "");
    return {
      cls: "rewrite",
      inner: `${kicker ? `<div class="kicker">${esc(kicker)}</div>` : ""}
      <div class="examples">${example({ tone: "bad", label: s.beforeLabel ?? "Before", text: s.before, strike: s.strike }, true)}
      <div class="down">${ICON.down}</div>
      ${example({ tone: "good", label: s.afterLabel ?? "After", text: s.after }, true)}</div>
      ${s.why ? `<p class="why">${fmt(s.why)}</p>` : ""}`,
    };
  },
  email: (s) => ({
    cls: "email-slide",
    inner: `${s.title ? `<h2>${fmt(s.title)}</h2>` : ""}
      <div class="email"><div class="erow"><span>Subject</span><b>${ph(s.subject)}</b></div>
      <div class="ebody">${s.body.map((p) => `<p>${ph(p).replace(/\n/g, "<br>")}</p>`).join("")}</div></div>`,
  }),
  /* A big number counting up (videos animate it), with rows beneath. */
  counter: (s) => ({
    cls: "counter-slide",
    inner: `${s.kicker ? `<div class="kicker">${esc(s.kicker)}</div>` : ""}<div class="counter"><div class="cnum" data-from="${Number(s.from ?? 0)}" data-to="${Number(s.to)}" data-suffix="${esc(s.suffix ?? "")}">${Number(s.to)}${esc(s.suffix ?? "")}</div><div class="clabel">${esc(s.label)}</div></div>
      ${s.rows?.length ? `<div class="apps">${s.rows
        .map((r) => `<div class="app"><span class="role">${esc(r)}</span><span class="ast">${ICON.check}${esc(s.status ?? "Applied")}</span></div>`)
        .join("")}</div>` : ""}`,
  }),
  /* Paper cards: a CV, a listing. [[text]] is a highlighter stroke; {{text|n}}
     is a numbered flag, shown only when the scene has reveal: true. An
     optional timer counts down from `timer` seconds. */
  doc: (s) => ({
    cls: s.reveal ? "doc-slide reveal" : "doc-slide",
    inner: `${s.kicker ? `<div class="kicker">${esc(s.kicker)}</div>` : ""}${s.title ? `<h2>${fmt(s.title)}</h2>` : ""}
      ${s.timer ? `<div class="timer"><span class="cnum" data-from="${Number(s.timer)}" data-to="0" data-linear="1">${Number(s.timer)}</span><span class="tl">seconds</span></div>` : ""}
      <div class="dcards">${s.cards
        .map(
          (c) => `<div class="dcard${c.tone ? " " + c.tone : ""}">${c.label ? `<div class="dlab">${esc(c.label)}</div>` : ""}${c.heading ? `<div class="dhead">${fmt(c.heading)}</div>` : ""}<div class="dlines">${c.lines
            .map((l) => `<p>${docLine(l)}</p>`)
            .join("")}</div></div>`,
        )
        .join("")}</div>`,
  }),
  /* A chatbot window. A message with typed: true is typed out in videos. */
  chat: (s) => ({
    cls: "chat-slide",
    inner: `${s.kicker ? `<div class="kicker">${esc(s.kicker)}</div>` : ""}${s.title ? `<h2>${fmt(s.title)}</h2>` : ""}
      <div class="chat"><div class="chathead"><i></i>${esc(s.bot ?? "AI chatbot")}</div>${s.messages
        .map((m) => `<div class="msg ${m.who}">${m.typed ? `<div class="typed"><span class="tx">${esc(m.text)}</span><span class="caret"></span><span class="rest"></span></div>` : fmt(m.text)}</div>`)
        .join("")}</div>`,
  }),
  /* Skill chips; tone "good" marks the ones that are proved. */
  chips: (s) => ({
    cls: "chips-slide",
    inner: `${s.kicker ? `<div class="kicker">${esc(s.kicker)}</div>` : ""}${s.title ? `<h2>${fmt(s.title)}</h2>` : ""}
      <div class="chips">${s.chips.map((c) => `<span class="chip ${c.tone ?? ""}">${c.tone === "good" ? ICON.check : ""}${esc(c.text)}</span>`).join("")}</div>`,
  }),
  /* An inbox of emails, with an optional tally of outcomes underneath. */
  inbox: (s) => ({
    cls: "inbox-slide",
    inner: `${s.title ? `<h2>${fmt(s.title)}</h2>` : ""}
      <div class="mails">${s.emails
        .map((m) => `<div class="mail"><div class="mtop"><span class="av">${esc(m.from[0])}</span><b>${esc(m.from)}</b><span class="mtime">${esc(m.time ?? "")}</span></div><div class="msub">${esc(m.subject)}</div><div class="mprev">${esc(m.preview)}</div></div>`)
        .join("")}</div>
      ${s.tally ? `<div class="tally">${s.tally.map((c) => `<span class="tchip ${c.tone}"><b>${esc(String(c.value))}</b> ${esc(c.label)}</span>`).join("")}</div>` : ""}`,
  }),
  /* A grid of identical files: "the same CV, 100 times". */
  files: (s) => ({
    cls: "files-slide",
    inner: `${s.grey ? `<p class="fcap a">${fmt(s.grey)}</p>` : ""}
      <div class="fgrid${(s.cols ?? 10) > 12 ? " tiny" : ""}" style="grid-template-columns:repeat(${s.cols ?? 10},1fr)">${Array.from({ length: s.count }, () => `<span class="file"><i></i><i></i><i></i><i></i><em>${esc(s.name)}</em></span>`).join("")}</div>
      ${s.ink ? `<p class="fcap b">${fmt(s.ink)}</p>` : ""}`,
  }),
  /* A real app screen, large, under a heading. */
  shot: (s) => ({
    cls: "shot-slide",
    inner: `${s.kicker ? `<div class="kicker">${esc(s.kicker)}</div>` : ""}<h2>${fmt(s.title)}</h2><div class="shotwrap big">${shot(s.shot)}</div>`,
  }),
  /* A line being typed. The video moves letters from .rest (laid out but
     hidden, so lines never reflow) into .tx, and the caret rides between. */
  typed: (s) => ({
    cls: "typed-slide",
    inner: `${s.kicker ? `<div class="kicker">${esc(s.kicker)}</div>` : ""}
      <div class="typed"><span class="tx">${esc(s.text)}</span><span class="caret"></span><span class="rest"></span></div>`,
  }),
  list: (s) => ({
    cls: "list",
    inner: `<h2>${fmt(s.title)}</h2><div class="items">${s.items
      .map((it) => `<div class="item"><span class="ik${String(it.label).length <= 2 ? " num" : ""}">${esc(it.label)}</span><span class="it">${fmt(it.text)}</span></div>`)
      .join("")}</div>`,
  }),
  cta: (s) => ({
    cls: "cta",
    inner: `${display(s.grey, s.ink)}<p class="lead">${fmt(s.body)}</p>${s.shot ? `<div class="shotwrap">${shot(s.shot)}</div>` : ""}`,
    foot: `<div class="cta-foot"><div class="pill">${esc(s.pill)}</div>${s.disclaimer ? `<div class="disclaimer">${esc(s.disclaimer)}</div>` : ""}</div>`,
  }),
};

function slideHtml(s, i, slides) {
  const n = slides.length;
  const build = BUILD[s.type];
  if (!build) throw new Error(`Unknown slide type "${s.type}"`);
  const b = build(s, slides);
  const last = i === n - 1;
  const foot = b.foot ?? `<div class="note">${fmt(s.note ?? "")}</div>${last ? "" : `<div class="next">${ICON.arrow}</div>`}`;
  return `<section class="slide ${b.cls}">
    <header class="top"><div class="brand">${mark()}<span>HireLens</span></div>${i > 0 ? `<div class="count">${i + 1}/${n}</div>` : ""}</header>
    <div class="body"><div class="inner">${b.inner}</div></div>
    <footer class="foot">${foot}</footer>
  </section>`;
}

function page(format, tint, slidesHtml, theme = THEME) {
  const { w, h, pad } = FORMATS[format] ?? format;
  const [t, ti] = TINTS[tint] ?? TINTS.sky;
  const families = ["Inter:opsz,wght@14..32,400..800", ...(theme.fonts ?? [])].map((f) => `family=${f}`).join("&");
  return `<!doctype html><html><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?${families}&display=block" rel="stylesheet">
<style>${css(w, h, pad, t, ti)}${theme.css}</style></head><body>${slidesHtml}</body></html>`;
}

/* ------------------------------------------------------------------ */
/* Style                                                               */
/* ------------------------------------------------------------------ */

const css = (w, h, [pt, pr, pb, pl], tint, tintInk) => `
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#d9d9de}
body{font-family:Inter,sans-serif;font-optical-sizing:auto;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
:root{--paper:#F5F5F7;--surface:#fff;--strong:#17181C;--ink:#2C2E33;--muted:#55585F;--subtle:#6E7178;--line:#E4E5EA;
  --blue:#0356EB;--good:#1E7A4E;--good-fill:#22A86B;--good-soft:#E7F5EE;--mid:#8F5B17;--mid-fill:#F2A23A;--bad:#B9362C;--bad-fill:#EB5B4D;--bad-soft:#FCECEA;
  --tint:${tint};--tint-ink:${tintInk}}
.slide{--k:1;width:${w}px;height:${h}px;position:relative;overflow:hidden;display:flex;flex-direction:column;
  padding:${pt}px ${pr}px ${pb}px ${pl}px;background:var(--paper);color:var(--ink);
  --fs-display:calc(var(--k)*96px);--fs-h2:calc(var(--k)*66px);--fs-lead:calc(var(--k)*37px);--fs-card:calc(var(--k)*35px);
  --fs-small:calc(var(--k)*26px);--gap:calc(var(--k)*44px)}
.top{flex:none;display:flex;align-items:center;justify-content:space-between;height:56px}
.brand{display:flex;align-items:center;gap:14px;font-size:30px;font-weight:620;letter-spacing:-0.012em;color:var(--strong)}
.brand .mark{width:40px;height:40px;color:var(--blue)}
.count{font-size:26px;font-weight:550;color:var(--subtle);font-variant-numeric:tabular-nums;letter-spacing:.01em}
.body{flex:1;min-height:0;display:flex;flex-direction:column}
.inner{margin:auto 0;padding:36px 0}
.foot{flex:none;display:flex;align-items:flex-end;justify-content:space-between;gap:32px;min-height:72px}
.note{font-size:var(--fs-small);line-height:1.42;color:var(--subtle);max-width:760px;text-wrap:pretty}
.next{flex:none;width:72px;height:72px;border-radius:50%;background:var(--strong);color:#fff;display:grid;place-items:center}
.next svg{width:30px;height:30px}
b{font-weight:640;color:var(--strong)}
.hl{color:var(--tint-ink)}

.display{font-size:var(--fs-display);line-height:1.04;letter-spacing:-0.037em;font-weight:640;color:var(--strong);text-wrap:balance}
.display .a{color:var(--subtle);font-weight:450}
.display .a,.display .b{display:block;text-wrap:balance}
h2{font-size:var(--fs-h2);line-height:1.08;letter-spacing:-0.032em;font-weight:640;color:var(--strong);text-wrap:balance}
.lead{font-size:var(--fs-lead);line-height:1.42;color:var(--muted);margin-top:calc(var(--k)*28px);text-wrap:pretty;max-width:880px}

/* cover */
.slide.cover{background:var(--tint)}
.cover .display{font-size:calc(var(--k)*106px);line-height:1.02}
.cover .display .a{color:var(--tint-ink);font-weight:450}
.eyebrow{display:inline-flex;font-size:calc(var(--k)*28px);font-weight:620;color:var(--tint-ink);background:rgba(255,255,255,.72);padding:14px 26px;border-radius:999px;margin-bottom:calc(var(--k)*46px)}
.sub{font-size:var(--fs-lead);line-height:1.38;color:var(--strong);opacity:.74;margin-top:calc(var(--k)*40px);max-width:820px;text-wrap:pretty}
.swipe{display:inline-flex;align-items:center;gap:14px;background:var(--strong);color:#fff;font-size:28px;font-weight:620;padding:20px 30px 20px 34px;border-radius:999px}
.swipe svg{width:28px;height:28px}

/* a point with no example cards carries the slide on its words alone */
.point.solo h2{font-size:calc(var(--k)*82px);line-height:1.05}
.point.solo .lead{font-size:calc(var(--k)*42px);margin-top:calc(var(--k)*36px)}

/* statement */
.statement .display{font-size:calc(var(--k)*84px);line-height:1.07}

/* badges and kickers */
.badge{width:calc(var(--k)*84px);height:calc(var(--k)*84px);border-radius:50%;background:var(--tint);color:var(--tint-ink);font-size:calc(var(--k)*38px);font-weight:700;display:grid;place-items:center;margin-bottom:var(--gap)}
.kicker{display:inline-block;font-size:calc(var(--k)*26px);font-weight:650;letter-spacing:.05em;text-transform:uppercase;color:var(--tint-ink);background:var(--tint);padding:12px 22px;border-radius:14px;margin-bottom:var(--gap)}
.small-lab{font-size:calc(var(--k)*23px);font-weight:650;letter-spacing:.06em;text-transform:uppercase;color:var(--subtle);margin-bottom:10px}

/* example cards */
.examples{display:flex;flex-direction:column;gap:calc(var(--k)*18px);margin-top:calc(var(--k)*44px)}
.ex{background:var(--surface);border-radius:30px;padding:calc(var(--k)*30px) calc(var(--k)*36px);box-shadow:0 1px 2px rgba(20,22,30,.05),0 10px 28px -14px rgba(20,22,30,.16)}
.ex .lab{display:flex;align-items:center;gap:12px;font-size:calc(var(--k)*23px);font-weight:680;letter-spacing:.06em;text-transform:uppercase;margin-bottom:calc(var(--k)*12px)}
.ex .lab i{width:32px;height:32px;border-radius:50%;display:grid;place-items:center}
.ex .lab svg{width:18px;height:18px}
.ex .txt{font-size:var(--fs-card);line-height:1.34}
.ex.bad .lab{color:var(--bad)} .ex.bad .lab i{background:var(--bad-soft)} .ex.bad .txt{color:var(--subtle)}
.ex.good .lab{color:var(--good)} .ex.good .lab i{background:var(--good-soft)} .ex.good .txt{color:var(--strong);font-weight:560;letter-spacing:-0.01em}
.ex.do .lab{color:var(--blue)} .ex.do .lab i{background:#E8F0FE} .ex.do .txt{color:var(--strong);font-weight:520;letter-spacing:-0.01em}
.ex.big .txt{font-size:calc(var(--k)*42px);line-height:1.26}
.ex.big.good .txt{font-size:calc(var(--k)*46px);font-weight:620;letter-spacing:-0.02em}
.down{display:grid;place-items:center;color:var(--subtle);height:calc(var(--k)*48px)}
.down svg{width:40px;height:40px}
.why{font-size:var(--fs-lead);color:var(--muted);margin-top:calc(var(--k)*36px);line-height:1.4}

/* checklist */
.checks{list-style:none;display:flex;flex-direction:column;gap:calc(var(--k)*18px);margin-top:var(--gap)}
.checks li{display:flex;align-items:center;gap:26px;background:var(--surface);border-radius:28px;padding:calc(var(--k)*30px) 34px;font-size:var(--fs-card);line-height:1.3;color:var(--ink);box-shadow:0 1px 2px rgba(20,22,30,.05),0 10px 28px -14px rgba(20,22,30,.16)}
.checks i{flex:none;width:52px;height:52px;border-radius:50%;background:var(--blue);color:#fff;display:grid;place-items:center}
.checks svg{width:28px;height:28px}

/* bars */
.bars{margin-top:var(--gap);display:flex;flex-direction:column;gap:calc(var(--k)*26px)}
.bar .row{display:flex;justify-content:space-between;align-items:baseline;font-size:calc(var(--k)*34px);font-weight:500;color:var(--ink);margin-bottom:calc(var(--k)*12px)}
.bar .val{font-weight:660;color:var(--strong);font-variant-numeric:tabular-nums}
.track{height:calc(var(--k)*20px);border-radius:999px;background:var(--line);overflow:hidden}
.fill{height:100%;border-radius:999px;background:var(--blue)}
.bar.hl-row{background:var(--tint);margin:0 -24px;padding:16px 24px 20px;border-radius:24px}
.bar.hl-row .row,.bar.hl-row .val{color:var(--tint-ink);font-weight:680}
.bar.hl-row .track{background:rgba(255,255,255,.8)}
.bar.hl-row .fill{background:var(--tint-ink)}

/* states */
.states{margin-top:var(--gap);display:flex;flex-direction:column;gap:calc(var(--k)*18px)}
.state{background:var(--surface);border-radius:30px;padding:calc(var(--k)*30px) 34px;display:grid;grid-template-columns:1fr auto;gap:10px 28px;align-items:center;box-shadow:0 1px 2px rgba(20,22,30,.05),0 10px 28px -14px rgba(20,22,30,.16)}
.state .lbl{display:flex;align-items:center;gap:16px;font-size:calc(var(--k)*34px);font-weight:620;color:var(--strong);letter-spacing:-0.01em}
.dot{flex:none;width:20px;height:20px;border-radius:50%}
.state .exq{grid-column:1;font-size:calc(var(--k)*28px);color:var(--subtle);padding-left:36px}
.state .cr{grid-row:1 / span 2;grid-column:2;text-align:right;font-size:calc(var(--k)*28px);font-weight:660;color:var(--strong)}
.meter{width:190px;height:14px;border-radius:999px;background:var(--line);margin-top:12px;overflow:hidden;margin-left:auto}
.meter span{display:block;height:100%;border-radius:999px}
.state.good .dot,.state.good .meter span{background:var(--good-fill)} .state.good .cr{color:var(--good)}
.state.mid .dot,.state.mid .meter span{background:var(--mid-fill)} .state.mid .cr{color:var(--mid)}
.state.bad .dot{background:var(--bad-fill)} .state.bad .cr{color:var(--bad)}

/* flow */
.flow{margin-top:var(--gap);display:flex;flex-direction:column;gap:calc(var(--k)*40px)}
.step{display:grid;grid-template-columns:auto 1fr;gap:30px;align-items:start;position:relative}
.step .no{width:76px;height:76px;border-radius:50%;background:var(--tint);color:var(--tint-ink);font-weight:700;font-size:34px;display:grid;place-items:center;position:relative;z-index:1}
.step:not(:last-child)::after{content:"";position:absolute;left:37px;top:76px;bottom:calc(var(--k)*-40px);width:2px;background:#D3D5DC}
.step h3{font-size:calc(var(--k)*42px);font-weight:640;letter-spacing:-0.022em;color:var(--strong);line-height:1.15;padding-top:12px}
.step p{font-size:calc(var(--k)*32px);line-height:1.4;color:var(--muted);margin-top:8px}

/* question */
.question .q{font-size:calc(var(--k)*74px);line-height:1.06}
.checking{margin-top:calc(var(--k)*44px)}
.checking p{font-size:var(--fs-lead);line-height:1.38;color:var(--ink)}
.question .examples{margin-top:calc(var(--k)*34px)}

/* formula */
.parts{margin-top:var(--gap);display:flex;flex-direction:column;gap:8px}
.part{display:flex;justify-content:space-between;align-items:center;gap:24px;background:var(--surface);border-radius:26px;padding:calc(var(--k)*28px) 34px;box-shadow:0 1px 2px rgba(20,22,30,.05),0 10px 28px -14px rgba(20,22,30,.16)}
.plab{font-size:calc(var(--k)*24px);font-weight:680;letter-spacing:.06em;text-transform:uppercase;color:var(--tint-ink);background:var(--tint);padding:10px 18px;border-radius:12px;white-space:nowrap}
.pex{font-size:calc(var(--k)*40px);font-weight:600;color:var(--strong);letter-spacing:-0.02em;text-align:right}
.plus{text-align:center;font-size:36px;font-weight:500;color:var(--subtle);line-height:1}
.sum{margin-top:calc(var(--k)*36px);background:var(--strong);border-radius:30px;padding:calc(var(--k)*34px) 38px}
.sum .small-lab{color:rgba(255,255,255,.6)}
.sum p{font-size:calc(var(--k)*46px);font-weight:620;color:#fff;letter-spacing:-0.022em;line-height:1.2;text-wrap:balance}

/* list */
.items{margin-top:var(--gap);display:flex;flex-direction:column;gap:calc(var(--k)*18px)}
.item{display:flex;align-items:center;gap:28px;background:var(--surface);border-radius:28px;padding:calc(var(--k)*32px) 34px;box-shadow:0 1px 2px rgba(20,22,30,.05),0 10px 28px -14px rgba(20,22,30,.16)}
.ik{flex:none;min-width:calc(var(--k)*150px);font-size:calc(var(--k)*26px);font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--tint-ink);background:var(--tint);padding:12px 18px;text-align:center;border-radius:14px;white-space:nowrap}
.ik.num{min-width:0;width:calc(var(--k)*60px);height:calc(var(--k)*60px);padding:0;border-radius:50%;display:grid;place-items:center;font-size:calc(var(--k)*28px)}

/* email template */
.email{margin-top:var(--gap);background:var(--surface);border-radius:30px;overflow:hidden;box-shadow:0 1px 2px rgba(20,22,30,.05),0 10px 28px -14px rgba(20,22,30,.16)}
.erow{display:flex;gap:18px;align-items:baseline;padding:calc(var(--k)*24px) 34px;border-bottom:1px solid var(--line);font-size:calc(var(--k)*28px);color:var(--subtle)}
.erow b{color:var(--strong);font-weight:600}
.ebody{padding:calc(var(--k)*30px) 34px;font-size:calc(var(--k)*31px);line-height:1.45;color:var(--ink)}
.ebody p+p{margin-top:calc(var(--k)*16px)}
.ph{color:var(--tint-ink);background:var(--tint);border-radius:8px;padding:0 .2em;font-weight:560}

/* typed line */
.typed{font-size:calc(var(--k)*62px);font-weight:620;letter-spacing:-0.025em;line-height:1.18;color:var(--strong);white-space:pre-wrap}
.typed .caret{display:inline-block;width:6px;height:.95em;background:var(--blue);vertical-align:-0.1em;margin-left:3px;margin-right:-9px;border-radius:2px}
.typed .rest{visibility:hidden}

/* counter */
.cnum{font-size:calc(var(--k)*250px);font-weight:700;letter-spacing:-0.06em;line-height:.9;color:var(--strong);font-variant-numeric:tabular-nums}
.clabel{font-size:calc(var(--k)*30px);font-weight:680;color:var(--tint-ink);margin-top:calc(var(--k)*16px);text-transform:uppercase;letter-spacing:.07em}
.apps{margin-top:var(--gap);display:flex;flex-direction:column;gap:calc(var(--k)*12px)}
.app{display:flex;justify-content:space-between;align-items:center;gap:20px;background:var(--surface);border-radius:22px;padding:calc(var(--k)*22px) 30px;font-size:calc(var(--k)*32px);color:var(--ink);box-shadow:0 1px 2px rgba(20,22,30,.05),0 10px 28px -14px rgba(20,22,30,.16)}
.app .ast{display:flex;align-items:center;gap:8px;font-size:calc(var(--k)*23px);font-weight:680;color:var(--blue);text-transform:uppercase;letter-spacing:.06em;white-space:nowrap}
.app .ast svg{width:22px;height:22px}

/* inbox */
.mails{margin-top:var(--gap);display:flex;flex-direction:column;gap:calc(var(--k)*14px)}
.mail{background:var(--surface);border-radius:24px;padding:calc(var(--k)*24px) 30px;box-shadow:0 1px 2px rgba(20,22,30,.05),0 10px 28px -14px rgba(20,22,30,.16)}
.mtop{display:flex;align-items:center;gap:14px;font-size:calc(var(--k)*27px);color:var(--strong)}
.mtop b{font-weight:620}
.av{flex:none;width:44px;height:44px;border-radius:50%;background:var(--line);color:var(--muted);display:grid;place-items:center;font-size:21px;font-weight:650}
.mtime{margin-left:auto;color:var(--subtle);font-size:calc(var(--k)*23px)}
.msub{font-size:calc(var(--k)*30px);font-weight:620;color:var(--ink);margin-top:12px;letter-spacing:-0.01em}
.mprev{font-size:calc(var(--k)*27px);color:var(--subtle);margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tally{display:flex;flex-wrap:wrap;gap:12px;margin-top:calc(var(--k)*30px)}
.tchip{font-size:calc(var(--k)*30px);padding:14px 24px;border-radius:999px;background:var(--surface);color:var(--ink)}
.tchip b{font-weight:720}
.tchip.bad{background:var(--bad-soft);color:var(--bad)}
.tchip.mid{background:var(--caution-soft,#FBF3E6);color:var(--mid)}
.tchip.good{background:var(--good-soft);color:var(--good)}

/* the same file, many times */
.fcap{font-size:calc(var(--k)*64px);line-height:1.06;letter-spacing:-0.032em;font-weight:640;color:var(--strong);text-wrap:balance}
.fcap.a{color:var(--subtle);font-weight:450}
.fgrid{display:grid;grid-template-columns:repeat(10,1fr);gap:calc(var(--k)*10px);margin:calc(var(--k)*40px) 0}
.file{position:relative;height:calc(var(--k)*92px);background:var(--surface);border-radius:8px;box-shadow:0 1px 2px rgba(20,22,30,.08),0 4px 10px -6px rgba(20,22,30,.22);padding:11px 10px 0;display:flex;flex-direction:column;gap:6px}
.file i{display:block;height:5px;border-radius:2px;background:var(--line)}
.file i:first-child{width:60%;background:var(--tint-ink);opacity:.55}
.file i:nth-child(3){width:80%}
.file em{position:absolute;left:0;right:0;bottom:7px;text-align:center;font-style:normal;font-size:12px;font-weight:700;color:var(--subtle);letter-spacing:.02em}

.fgrid.tiny{gap:calc(var(--k)*6px)}
.fgrid.tiny .file{height:calc(var(--k)*46px);padding:6px 5px 0;gap:4px;border-radius:5px}
.fgrid.tiny .file i{height:3px}
.fgrid.tiny .file em{display:none}

/* a large app screen */
.shotwrap.big .shot{width:100%}

/* a stamp across a statement */
.stamp{display:inline-block;margin-top:calc(var(--k)*48px);border:5px solid var(--bad);color:var(--bad);font-size:calc(var(--k)*44px);font-weight:800;letter-spacing:.14em;text-transform:uppercase;padding:10px 28px;border-radius:12px;transform:rotate(-6deg);opacity:.9}

/* paper cards: a CV, a listing */
.timer{display:flex;align-items:baseline;gap:16px;margin-top:calc(var(--k)*8px)}
.timer .cnum{font-size:calc(var(--k)*128px);line-height:1;color:var(--bad)}
.timer .tl{font-size:calc(var(--k)*28px);font-weight:680;text-transform:uppercase;letter-spacing:.07em;color:var(--subtle)}
.dcards{display:flex;flex-direction:column;gap:calc(var(--k)*16px);margin-top:calc(var(--k)*30px)}
.dcard{background:var(--surface);border-radius:24px;padding:calc(var(--k)*30px) 34px;box-shadow:0 1px 2px rgba(20,22,30,.05),0 10px 28px -14px rgba(20,22,30,.16)}
.dlab{font-size:calc(var(--k)*22px);font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--tint-ink);margin-bottom:calc(var(--k)*12px)}
.dhead{font-size:calc(var(--k)*40px);font-weight:650;color:var(--strong);letter-spacing:-0.02em;line-height:1.15}
.dlines{margin-top:calc(var(--k)*14px);display:flex;flex-direction:column;gap:calc(var(--k)*10px)}
.dlines p{font-size:calc(var(--k)*33px);line-height:1.4;color:var(--ink)}
.hlm{background:linear-gradient(#FFE27A,#FFE27A) no-repeat 0 0/100% 100%;border-radius:6px;padding:0 4px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.dcard.good .hlm{background-image:linear-gradient(#C9EED8,#C9EED8)}
.dcard.bad .hlm{background-image:linear-gradient(#FBD3CE,#FBD3CE)}
.flag sup{display:none}
.flag .nw{white-space:nowrap}
.reveal .flag{background:var(--bad-soft);color:var(--bad);border-radius:6px;padding:0 4px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.reveal .flag sup{display:inline-grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--bad);color:#fff;font-size:19px;font-weight:700;margin-left:6px;vertical-align:5px;line-height:1}

/* chatbot window */
.chat{margin-top:var(--gap);background:var(--surface);border-radius:32px;padding:calc(var(--k)*28px);box-shadow:0 1px 2px rgba(20,22,30,.05),0 10px 28px -14px rgba(20,22,30,.16)}
.chathead{display:flex;align-items:center;gap:12px;font-size:calc(var(--k)*24px);font-weight:680;color:var(--subtle);text-transform:uppercase;letter-spacing:.07em;margin-bottom:calc(var(--k)*8px)}
.chathead i{width:14px;height:14px;border-radius:50%;background:var(--good-fill)}
.msg{max-width:86%;width:fit-content;font-size:calc(var(--k)*34px);line-height:1.38;padding:calc(var(--k)*20px) calc(var(--k)*26px);border-radius:28px;margin-top:calc(var(--k)*16px)}
.msg.you{margin-left:auto;background:var(--blue);color:#fff;border-bottom-right-radius:8px}
.msg.ai{background:#EEF0F4;color:var(--strong);border-bottom-left-radius:8px}
.msg .typed{font:inherit;letter-spacing:0;color:inherit;line-height:inherit}

/* skill chips */
.chips{display:flex;flex-wrap:wrap;gap:calc(var(--k)*12px);margin-top:var(--gap)}
.chip{display:inline-flex;align-items:center;gap:8px;font-size:calc(var(--k)*32px);padding:calc(var(--k)*14px) calc(var(--k)*24px);border-radius:999px;background:var(--surface);color:var(--subtle);box-shadow:0 1px 2px rgba(20,22,30,.06)}
.chip.good{background:var(--good-soft);color:var(--good);font-weight:640}
.chip svg{width:22px;height:22px}
.it{font-size:var(--fs-card);line-height:1.32;color:var(--ink)}

/* call to action */
.slide.cta{background:var(--blue);color:#fff}
.cta .brand,.cta .brand .mark{color:#fff}
.cta .count{color:rgba(255,255,255,.72)}
.cta .display{color:#fff;font-size:calc(var(--k)*76px);line-height:1.06}
.cta .display .a{color:rgba(255,255,255,.74)}
.cta .lead{color:rgba(255,255,255,.9);font-size:calc(var(--k)*35px)}
.cta b{color:#fff}
.shotwrap{margin-top:calc(var(--k)*48px)}
.shot{position:relative;overflow:hidden;width:calc(var(--k)*560px);border-radius:34px;background:#fff;box-shadow:0 2px 4px rgba(0,16,64,.18),0 40px 80px -30px rgba(0,16,64,.6)}
.shot img{position:absolute;display:block}
.cta-foot{display:flex;flex-direction:column;gap:16px}
.pill{display:inline-flex;align-self:flex-start;background:#fff;color:var(--blue);font-weight:660;font-size:30px;padding:20px 32px;border-radius:999px;letter-spacing:-0.005em}
.disclaimer{font-size:22px;color:rgba(255,255,255,.72)}

/* video cover */
.vcover .display{font-size:calc(var(--k)*118px);line-height:1.0}
`;

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

/*
 * Each style is a layer over the base CSS above: it re-points the colour
 * variables and restyles a few parts. The layout, the words and the type
 * fitting stay the same, so any carousel renders in any style.
 *
 * Pick one with `export const STYLE = "…"` in content.mjs, or for a single
 * run with --style=name. `--styles` renders them side by side.
 */
const STYLES = {
  soft: {
    label: "Soft",
    blurb: "Pastel cover, light-grey slides, white cards. The first version.",
    css: "",
  },

  blue: {
    label: "Bold blue",
    blurb: "Every slide in the logo blue with white type. The last slide flips to white.",
    css: `
.slide{--paper:#0356EB;--strong:#fff;--ink:#fff;--muted:rgba(255,255,255,.9);--subtle:rgba(255,255,255,.8);--line:rgba(255,255,255,.24)}
.slide.cover{background:#0356EB}
.brand .mark{color:#fff}
.cover .display .a{color:rgba(255,255,255,.72)}
.eyebrow{background:rgba(255,255,255,.16);color:#fff}
.sub{color:#fff;opacity:.86}
.swipe,.next{background:#fff;color:#0356EB}
.badge,.kicker,.step .no{background:rgba(255,255,255,.16);color:#fff}
.hl{color:#fff;text-decoration:underline;text-decoration-thickness:3px;text-underline-offset:6px}
.ex,.checks li,.state,.part,.item{--strong:#17181C;--ink:#2C2E33;--muted:#55585F;--subtle:#6E7178;--line:#E4E5EA;box-shadow:0 24px 48px -28px rgba(0,20,80,.55)}
.fill{background:#fff}
.bar.hl-row{background:#fff}
.bar.hl-row .row,.bar.hl-row .val{color:#0356EB}
.bar.hl-row .fill{background:#0356EB}
.bar.hl-row .track{background:#E4E5EA}
.step:not(:last-child)::after{background:rgba(255,255,255,.3)}
.sum{background:#022C7A}
.down{color:rgba(255,255,255,.72)}
.slide.cta{background:#fff;--strong:#17181C;--ink:#2C2E33;--muted:#55585F;--subtle:#6E7178}
.cta .brand{color:#17181C} .cta .brand .mark{color:#0356EB}
.cta .count{color:#6E7178}
.cta .display{color:#17181C} .cta .display .a{color:#6E7178}
.cta .lead{color:#55585F} .cta b{color:#17181C}
.pill{background:#0356EB;color:#fff}
.disclaimer{color:#6E7178}
.shot{box-shadow:0 2px 4px rgba(0,16,64,.08),0 30px 60px -30px rgba(0,16,64,.35);outline:1px solid #E4E5EA}
`,
  },

  night: {
    label: "Night",
    blurb: "Near-black slides, white type, the pastel colour on the cover line. Ends on the blue.",
    css: `
.slide{--paper:#0B0C0F;--surface:#16181D;--strong:#F4F5F7;--ink:#E2E4E9;--muted:#A6AAB3;--subtle:#8A8F99;--line:rgba(255,255,255,.1);
  --blue:#4A8DFF;--good:#4CC38A;--good-soft:rgba(76,195,138,.15);--bad:#FF7B6F;--bad-soft:rgba(255,123,111,.15);--mid:#F2B05E}
.slide.cover{background:#0B0C0F}
.brand .mark{color:#4A8DFF}
.cover .display .a{color:var(--tint)}
.eyebrow{background:rgba(255,255,255,.07);color:var(--tint)}
.sub{color:var(--muted);opacity:1}
.swipe,.next{background:#F4F5F7;color:#0B0C0F}
.badge,.kicker,.step .no,.plab,.ik{background:rgba(255,255,255,.07);color:var(--tint)}
.hl{color:var(--tint)}
.ex,.checks li,.state,.part,.item{box-shadow:none;border:1px solid rgba(255,255,255,.07)}
.ex.do .lab i{background:rgba(74,141,255,.16)}
.checks i{background:#4A8DFF}
.fill{background:#4A8DFF}
.bar.hl-row{background:rgba(255,255,255,.06)}
.bar.hl-row .row,.bar.hl-row .val{color:var(--tint)}
.bar.hl-row .fill{background:var(--tint)}
.bar.hl-row .track{background:rgba(255,255,255,.1)}
.step:not(:last-child)::after{background:rgba(255,255,255,.14)}
.sum{background:#F4F5F7} .sum p{color:#0B0C0F} .sum .small-lab{color:rgba(11,12,15,.55)}
.slide.cta{background:#0356EB;--strong:#fff}
.shot{box-shadow:0 40px 80px -30px rgba(0,0,0,.7)}
`,
  },

  paper: {
    label: "Paper & serif",
    blurb: "Warm paper, big serif headlines, the punchline under a highlighter stroke. Reads like notes.",
    fonts: ["Instrument+Serif:ital@0;1"],
    families: ["Instrument Serif"],
    load: ['400 80px "Instrument Serif"', 'italic 400 80px "Instrument Serif"'],
    css: `
.slide{--paper:#FAF7F1;--line:#E8E2D6}
.slide.cover{background:#FAF7F1}
.display,h2,.sum p{font-family:"Instrument Serif",Georgia,serif;font-weight:400;letter-spacing:-0.012em}
.display{line-height:1}
.display .a{font-style:italic;font-weight:400;color:var(--subtle)}
.cover .display{font-size:calc(var(--k)*132px);line-height:.98}
.cover .display .a{color:var(--subtle)}
.display .m{background:linear-gradient(transparent 58%,var(--tint) 58%,var(--tint) 94%,transparent 94%);-webkit-box-decoration-break:clone;box-decoration-break:clone;padding:0 .05em}
.statement .display{font-size:calc(var(--k)*104px)}
.cta .display{font-size:calc(var(--k)*92px)}
.cta .display .m{background:none;padding:0}
h2{font-size:calc(var(--k)*84px);line-height:1}
.point.solo h2{font-size:calc(var(--k)*102px)}
.question .q{font-size:calc(var(--k)*94px)}
.eyebrow{background:none;padding:0;border-radius:0;font-size:calc(var(--k)*25px);letter-spacing:.12em;text-transform:uppercase;font-weight:650;color:var(--tint-ink)}
.badge{width:auto;height:auto;background:none;border-radius:0;display:block;font-family:"Instrument Serif",serif;font-style:italic;font-weight:400;font-size:calc(var(--k)*64px);line-height:1;color:var(--tint-ink);margin-bottom:calc(var(--k)*18px)}
.badge::before{content:"No. "}
.kicker{background:none;padding:0;border-radius:0;letter-spacing:.12em;color:var(--tint-ink)}
.ex,.checks li,.state,.part,.item{box-shadow:none;border:1.5px solid var(--line);border-radius:20px;background:#fff}
.sum p{font-size:calc(var(--k)*60px);line-height:1.04}
.step .no{font-family:"Instrument Serif",serif;font-style:italic;font-weight:400;font-size:44px}
.sub{opacity:.7}
`,
  },

  poster: {
    label: "Poster",
    blurb: "Huge heavy type, square corners, black rules instead of cards. Loud in the feed.",
    css: `
.slide{--paper:#fff}
.display{font-weight:800;letter-spacing:-0.055em;line-height:.93}
.display .a{font-weight:800;color:#BEC0C6}
.cover .display{font-size:calc(var(--k)*146px);line-height:.9}
.cover .display .a{color:var(--tint-ink);opacity:.55}
.statement .display{font-size:calc(var(--k)*104px)}
.cta .display{font-size:calc(var(--k)*86px)}
.cta .display .a{color:rgba(255,255,255,.6)}
h2{font-weight:800;letter-spacing:-0.05em;line-height:.95;font-size:calc(var(--k)*80px)}
.point.solo h2{font-size:calc(var(--k)*108px)}
.question .q{font-size:calc(var(--k)*92px)}
.lead{color:var(--ink)}
.badge{width:auto;height:auto;background:none;border-radius:0;display:block;font-size:calc(var(--k)*220px);font-weight:800;letter-spacing:-0.07em;line-height:.78;color:var(--tint-ink);margin-bottom:calc(var(--k)*30px)}
.eyebrow,.kicker{border-radius:0;background:var(--strong);color:#fff}
.ex,.checks li,.state,.part,.item{border-radius:0;box-shadow:none;background:transparent;border-top:5px solid var(--strong);padding-left:0;padding-right:0}
.ex.bad{border-top-color:#D6D8DD}
.ex .lab i{display:none}
.ex.good .txt,.ex.do .txt{font-weight:700;letter-spacing:-0.025em}
.checks i,.swipe,.next,.pill,.shot,.sum,.plab,.ik,.step .no{border-radius:0}
.step .no{background:var(--strong);color:#fff}
.fill,.track,.meter,.meter span{border-radius:0}
.bar.hl-row{border-radius:0}
`,
  },
};

/* Shrink a slide's type until its content fits, and report any that cannot. */
const FIT = `(() => {
  const out = [];
  document.querySelectorAll('.slide').forEach((s, i) => {
    const body = s.querySelector('.body'), inner = s.querySelector('.inner');
    let k = 1;
    const over = () => inner.offsetHeight > body.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1;
    while (over() && k > 0.66) { k = +(k - 0.02).toFixed(2); s.style.setProperty('--k', k); }
    out.push({ i, k, overflow: over() });
  });
  return out;
})()`;

/* `fonts.check` answers true for a family the page never declared, so each
   family is also looked up in the set and must actually be loaded. */
const ready = (theme) => `(async () => {
  const specs = ${JSON.stringify(["450 40px Inter", "640 40px Inter", "800 40px Inter", ...(theme.load ?? [])])};
  const families = ${JSON.stringify(["Inter", ...(theme.families ?? [])])};
  await Promise.all(specs.map((s) => document.fonts.load(s)));
  await document.fonts.ready;
  await Promise.all([...document.images].map((im) => im.decode().catch(() => { throw new Error("image failed: " + im.src); })));
  return specs.every((s) => document.fonts.check(s)) &&
    families.every((fam) => [...document.fonts].some((f) => f.family.replace(/"/g, "") === fam && f.status === "loaded"));
})()`;

/* ------------------------------------------------------------------ */
/* Browser                                                             */
/* ------------------------------------------------------------------ */

/* Edge on Windows is a launcher: killing the child leaves the real browser
   and its helpers running. Everything we started carries our profile path,
   so close by that (see scripts/shoot-screens.mjs for the longer story). */
const closeBrowser = (child) => {
  if (process.platform !== "win32") return child?.kill();
  spawnSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      `Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*hirelens-marketing-profile*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`,
    ],
    { stdio: "ignore" },
  );
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
let seq = 0;
const pending = new Map();
const waiters = [];
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
const once = (method, ms = 60000) =>
  new Promise((res, rej) => {
    const w = { method, res };
    waiters.push(w);
    setTimeout(() => {
      const i = waiters.indexOf(w);
      if (i >= 0) {
        waiters.splice(i, 1);
        rej(new Error(`timed out waiting for ${method}`));
      }
    }, ms);
  });
async function evaluate(expression) {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
async function load(file, w, h, theme = THEME) {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const loaded = once("Page.loadEventFired");
  await send("Page.navigate", { url: pathToFileURL(file).href });
  await loaded;
  if (!(await evaluate(ready(theme)))) throw new Error("The fonts did not load, so nothing was saved. Check the internet connection and run again.");
}
async function capture(file, clip) {
  const r = await send("Page.captureScreenshot", { format: "png", clip: { ...clip, scale: 1 }, captureBeyondViewport: true });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(r.data, "base64"));
}

async function connect() {
  closeBrowser();
  const child = spawn(
    EDGE,
    ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", `--user-data-dir=${PROFILE}`, "--window-size=1080,1920", "--force-device-scale-factor=1", `--remote-debugging-port=${PORT}`, "about:blank"],
    { stdio: "ignore" },
  );
  let target;
  for (let t = 0; t < 80 && !target; t++) {
    await sleep(250);
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((x) => x.type === "page");
    } catch {}
  }
  if (!target) throw new Error(`Could not reach Edge on port ${PORT}. Is EDGE_PATH right? (${EDGE})`);
  await new Promise((res, rej) => {
    ws = new WebSocket(target.webSocketDebuggerUrl);
    ws.onopen = res;
    ws.onerror = rej;
    /* A browser that dies must fail the run, not leave it waiting forever. */
    ws.onclose = () => { for (const p of pending.values()) p.rej(new Error("the browser closed unexpectedly; run this again")); pending.clear(); };
    ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? p.rej(new Error(msg.error.message)) : p.res(msg.result);
      } else if (msg.method) {
        for (const w of [...waiters]) if (w.method === msg.method) { waiters.splice(waiters.indexOf(w), 1); w.res(msg.params); }
      }
    };
  });
  await send("Page.enable");
  await send("Runtime.enable");
  return child;
}

/* ------------------------------------------------------------------ */
/* Jobs                                                                */
/* ------------------------------------------------------------------ */

const pad2 = (n) => String(n).padStart(2, "0");
const warnings = [];

async function renderCarousel(c) {
  for (const format of Object.keys(FORMATS)) {
    const { w, h } = FORMATS[format];
    const n = c.slides.length;
    const html = page(format, c.tint, c.slides.map((s, i) => slideHtml(s, i, c.slides)).join(""));
    const file = path.join(HTML_DIR, `${c.slug}-${format}.html`);
    fs.writeFileSync(file, html);
    await load(file, w, h * n);
    for (const f of await evaluate(FIT)) if (f.overflow) warnings.push(`${format}/${c.slug} slide ${f.i + 1} still overflows at the smallest type size — shorten its text.`);
    const dir = path.join(OUT, format, c.slug);
    fs.rmSync(dir, { recursive: true, force: true });
    for (let i = 0; i < n; i++) await capture(path.join(dir, `${pad2(i + 1)}.png`), { x: 0, y: i * h, width: w, height: h });
  }
  await overview(c);
  console.log(`✓ ${c.slug} (${c.slides.length} slides)`);
}

async function overview(c) {
  const cols = Math.min(c.slides.length, 5);
  const tw = 324, th = 405, gap = 24, padding = 40;
  const rows = Math.ceil(c.slides.length / cols);
  const W = padding * 2 + cols * tw + (cols - 1) * gap;
  const H = padding * 2 + rows * th + (rows - 1) * gap;
  const imgs = c.slides
    .map((_, i) => `<img src="${pathToFileURL(path.join(OUT, "instagram", c.slug, `${pad2(i + 1)}.png`)).href}?v=${Date.now()}">`)
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>*{margin:0}body{background:#E2E3E8;padding:${padding}px;display:grid;grid-template-columns:repeat(${cols},${tw}px);gap:${gap}px;width:${W}px}img{width:${tw}px;height:${th}px;border-radius:14px;box-shadow:0 6px 18px -8px rgba(0,0,0,.25)}</style></head><body>${imgs}</body></html>`;
  const file = path.join(HTML_DIR, `${c.slug}-overview.html`);
  fs.writeFileSync(file, html);
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const loaded = once("Page.loadEventFired");
  await send("Page.navigate", { url: pathToFileURL(file).href });
  await loaded;
  await evaluate(`Promise.all([...document.images].map((i) => i.decode()))`);
  await capture(path.join(OUT, "overview", `${c.slug}.png`), { x: 0, y: 0, width: W, height: H });
}

async function renderCovers() {
  const { w, h } = FORMATS.tiktok;
  const dir = path.join(OUT, "video-covers");
  fs.rmSync(dir, { recursive: true, force: true });
  for (const v of VIDEO_COVERS) {
    const slide = `<section class="slide cover vcover">
      <header class="top"><div class="brand">${mark()}<span>HireLens</span></div></header>
      <div class="body"><div class="inner"><div class="eyebrow">${esc(v.eyebrow)}</div>${display(v.grey, v.ink)}</div></div>
      <footer class="foot"></footer></section>`;
    const file = path.join(HTML_DIR, `cover-${v.slug}.html`);
    fs.writeFileSync(file, page("tiktok", v.tint, slide));
    await load(file, w, h);
    for (const f of await evaluate(FIT)) if (f.overflow) warnings.push(`video cover ${v.slug} overflows — shorten it.`);
    await capture(path.join(dir, `${pad2(v.n)}-${v.slug}.png`), { x: 0, y: 0, width: w, height: h });
  }
  console.log(`✓ video covers (${VIDEO_COVERS.length})`);
}

/* The same three slides (cover, a slide with examples, the last one) in every
   other style, one row each, saved as out/style-options.png. */
async function renderStyleOptions(names) {
  const c = CAROUSELS[0];
  const pick = [0, c.slides.findIndex((s) => s.examples?.length > 1), c.slides.length - 1].map((i) => (i < 0 ? 1 : i));
  const { w, h } = FORMATS.instagram;
  const rows = [];
  for (const [r, name] of names.entries()) {
    const theme = STYLES[name];
    const file = path.join(HTML_DIR, `style-${name}.html`);
    fs.writeFileSync(file, page("instagram", c.tint, pick.map((i) => slideHtml(c.slides[i], i, c.slides)).join(""), theme));
    await load(file, w, h * pick.length, theme);
    for (const f of await evaluate(FIT)) if (f.overflow) warnings.push(`style ${name}: slide ${pick[f.i] + 1} overflows.`);
    const imgs = [];
    for (let j = 0; j < pick.length; j++) {
      const png = path.join(HTML_DIR, `style-${name}-${j}.png`);
      await capture(png, { x: 0, y: j * h, width: w, height: h });
      imgs.push(`<img src="${pathToFileURL(png).href}?v=${Date.now()}">`);
    }
    rows.push(`<section><h2><b>${String.fromCharCode(65 + r)} · ${esc(theme.label)}</b><span>${esc(theme.blurb)}</span></h2><div class="row">${imgs.join("")}</div></section>`);
  }
  const tw = 360, th = 450, gap = 20, padding = 48;
  const W = padding * 2 + 3 * tw + 2 * gap;
  const sheet = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&display=block" rel="stylesheet">
<style>*{margin:0;box-sizing:border-box}body{width:${W}px;background:#E4E5EA;padding:${padding}px;font-family:Inter,sans-serif;color:#17181C}
section+section{margin-top:44px}h2{font-size:24px;font-weight:450;color:#55585F;margin-bottom:16px;display:flex;gap:14px;align-items:baseline}
h2 b{font-size:30px;font-weight:650;color:#17181C;letter-spacing:-0.02em;white-space:nowrap}
.row{display:grid;grid-template-columns:repeat(3,${tw}px);gap:${gap}px}img{width:${tw}px;height:${th}px;border-radius:14px;box-shadow:0 6px 18px -8px rgba(0,0,0,.3)}</style>
</head><body>${rows.join("")}</body></html>`;
  const file = path.join(HTML_DIR, "style-options.html");
  fs.writeFileSync(file, sheet);
  await load(file, W, 1000, STYLES.soft);
  const H = await evaluate("document.documentElement.scrollHeight");
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await capture(path.join(OUT, "style-options.png"), { x: 0, y: 0, width: W, height: H });
  console.log(`✓ style options (${names.join(", ")})`);
}

async function renderProfile() {
  const s = 1080;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>*{margin:0}body{width:${s}px;height:${s}px;background:#0356EB;display:grid;place-items:center}.mark{width:${s * 0.5}px;height:${s * 0.5}px;color:#fff}</style></head><body>${mark()}</body></html>`;
  const file = path.join(HTML_DIR, "profile.html");
  fs.writeFileSync(file, html);
  await send("Emulation.setDeviceMetricsOverride", { width: s, height: s, deviceScaleFactor: 1, mobile: false });
  const loaded = once("Page.loadEventFired");
  await send("Page.navigate", { url: pathToFileURL(file).href });
  await loaded;
  await capture(path.join(OUT, "profile-picture.png"), { x: 0, y: 0, width: s, height: s });
  console.log("✓ profile picture");
}

/* ------------------------------------------------------------------ */

const flags = process.argv.slice(2).filter((a) => a.startsWith("--"));
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const STYLE_NAME = flags.find((f) => f.startsWith("--style="))?.slice("--style=".length) ?? STYLE ?? "soft";
if (!STYLES[STYLE_NAME]) {
  console.error(`Unknown style "${STYLE_NAME}". Styles: ${Object.keys(STYLES).join(", ")}.`);
  process.exit(1);
}
const THEME = STYLES[STYLE_NAME];

/* The video builder (video.mjs) reuses the slide markup, styles and browser. */
export function disconnect(child) {
  try { ws?.close(); } catch {}
  closeBrowser(child);
}
export { BUILD, FORMATS, STYLES, THEME, TINTS, HTML_DIR, OUT, ROOT, FIT, warnings, page, slideHtml, esc, fmt, connect, send, evaluate, load, capture, closeBrowser, sleep };

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
const showStyles = flags.includes("--styles");
const want = (name) => !showStyles && (args.length === 0 || args.includes(name));
const unknown = args.filter((a) => a !== "covers" && a !== "profile" && !CAROUSELS.some((c) => c.slug === a));
if (unknown.length) {
  console.error(`Unknown: ${unknown.join(", ")}. Carousels: ${CAROUSELS.map((c) => c.slug).join(", ")}, plus "covers" and "profile".`);
  process.exit(1);
}

fs.mkdirSync(HTML_DIR, { recursive: true });
let child;
try {
  child = await connect();
  if (showStyles) await renderStyleOptions(Object.keys(STYLES).filter((n) => n !== STYLE_NAME));
  for (const c of CAROUSELS) if (want(c.slug)) await renderCarousel(c);
  if (want("covers")) await renderCovers();
  if (want("profile")) await renderProfile();
} finally {
  try { ws?.close(); } catch {}
  closeBrowser(child);
}
if (warnings.length) {
  console.warn("\n" + warnings.map((w) => "! " + w).join("\n"));
  process.exitCode = 1;
}
console.log(`\nSaved to ${path.relative(process.cwd(), OUT) || OUT}`);
}
