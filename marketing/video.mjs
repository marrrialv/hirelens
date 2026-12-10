#!/usr/bin/env node
/**
 * Render the faceless videos to MP4: 1080×1920, 30 fps, H.264, silent.
 *
 *   node marketing/video.mjs                     all ten (about 2 minutes each)
 *   node marketing/video.mjs cv-points ...       just the ones named
 *
 * Output (marketing/out/videos/):
 *   NN-<slug>.mp4         the video
 *   NN-<slug>-cover.png   its first scene, for the Instagram Reel cover
 *
 * How it works. Each video is a stack of slides built with the carousels'
 * markup and style (render.mjs), animated with CSS. Nothing plays in real
 * time: for every frame, every animation is paused and set to that frame's
 * exact time, the browser takes a picture, and the browser's own H.264
 * encoder (WebCodecs) encodes it. Frames where nothing moves reuse the last
 * picture. This file then writes the MP4 container around the encoded frames.
 * No ffmpeg and nothing to install, only Microsoft Edge.
 *
 * The videos have no sound on purpose. Add a sound inside TikTok or Instagram:
 * business accounts can only use the platforms' commercial music libraries.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { VIDEOS } from "./video-content.mjs";
import { VOICE } from "./voice-content.mjs";
import { FORMATS, THEME, OUT, HTML_DIR, FIT, warnings, page, slideHtml, connect, disconnect, send, evaluate, load } from "./render.mjs";

const FPS = 30;
const { w: W, h: H } = FORMATS.tiktok;
/* --sound adds narration and effects (and, with --music, a music bed), times
   each scene to what is said,
   and saves to out/videos-sound, leaving the silent versions in out/videos. */
const SOUND = process.argv.includes("--sound");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUTNAME = process.argv.find((a) => a.startsWith("--out="))?.slice(6);
const VOUT = path.join(OUT, OUTNAME ?? (SOUND ? "videos-sound" : "videos"));
const LIB = process.env.LEMO_OPUSCAR_HOME ?? path.join(process.env.USERPROFILE ?? "", "lemo-opuscar");
const PYTHON = path.join(LIB, ".venv", "Scripts", "python.exe");
const pad2 = (n) => String(n).padStart(2, "0");

/* ------------------------------------------------------------------ */
/* Motion                                                              */
/* ------------------------------------------------------------------ */

const VIDEO_CSS = `
html,body{background:var(--paper);width:${W}px;height:${H}px;overflow:hidden}
body{position:relative}
.scene{position:absolute;left:0;top:0}
.count,.next,.swipe{display:none!important}
/* brandAtEnd: the logo is kept off every scene but the last; the space stays. */
.nobrand .brand{visibility:hidden}
@keyframes sceneIn{from{opacity:0}to{opacity:1}}
@keyframes sceneOut{from{opacity:1}to{opacity:0}}
@keyframes rise{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes appear{from{opacity:0}to{opacity:1}}
@keyframes strike{from{background-size:0% 5px}to{background-size:100% 5px}}
@keyframes blink{0%,100%{opacity:1}50%{opacity:0}}
@keyframes pop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}
@keyframes mark{from{background-size:0% 100%}to{background-size:100% 100%}}
@keyframes flagIn{from{background-color:transparent;color:var(--ink)}to{background-color:var(--bad-soft);color:var(--bad)}}
@keyframes stamp{0%{opacity:0;transform:rotate(-6deg) scale(1.9)}65%{opacity:1;transform:rotate(-6deg) scale(.94)}100%{opacity:.9;transform:rotate(-6deg) scale(1)}}
.dlines p{font-size:calc(var(--k)*44px);line-height:1.34}
.dhead{font-size:calc(var(--k)*50px)}
.dlab{font-size:calc(var(--k)*26px)}
.erow{font-size:calc(var(--k)*32px)}
.ebody{font-size:calc(var(--k)*42px);line-height:1.4}
.ebody p+p{margin-top:calc(var(--k)*20px)}
.msg{font-size:calc(var(--k)*38px)}
.chip{font-size:calc(var(--k)*36px)}
.fill,.meter span{transform-origin:left center}
.strike .s{background:linear-gradient(var(--bad),var(--bad)) no-repeat 0 56%/0% 5px;-webkit-box-decoration-break:clone;box-decoration-break:clone}

/* A video is read once, at its own speed, on a phone: everything a size up
   from the carousels. The slide still shrinks to fit if a scene runs long. */
.slide{--fs-display:calc(var(--k)*100px);--fs-h2:calc(var(--k)*80px);--fs-lead:calc(var(--k)*46px);--fs-card:calc(var(--k)*42px);--fs-small:calc(var(--k)*30px)}
.cover .display{font-size:calc(var(--k)*118px)}
.statement .display{font-size:calc(var(--k)*96px)}
.point.solo h2{font-size:calc(var(--k)*92px)}
.point.solo .lead{font-size:calc(var(--k)*50px)}
.ex .lab{font-size:calc(var(--k)*27px)}
.ex.big .txt{font-size:calc(var(--k)*48px)}
.ex.big.good .txt{font-size:calc(var(--k)*52px)}
.why{font-size:calc(var(--k)*42px)}
.kicker{font-size:calc(var(--k)*30px)}
.bar .row{font-size:calc(var(--k)*40px)}
.state .lbl{font-size:calc(var(--k)*40px)}
.state .exq,.state .cr{font-size:calc(var(--k)*32px)}
.ik{font-size:calc(var(--k)*30px)}
.typed{font-size:calc(var(--k)*72px)}
.cta .display{font-size:calc(var(--k)*88px)}
.cta .lead{font-size:calc(var(--k)*42px)}
.pill{font-size:34px}
/* "Not affiliated with…" and "The story is fictional" must be readable on a phone. */
.disclaimer{font-size:30px;color:rgba(255,255,255,.85)}
`;

/*
 * Runs in the page. __schedule() gives every scene and every part of it an
 * absolute start time; __seek() moves the whole page to one instant; the
 * rest feeds the encoder.
 */
const PAGE_JS = String.raw`(() => {
  const PARTS = ".eyebrow,.display .a,.display .b,.sub,.badge,.kicker,h2,.lead,.ex,.down,.checks li,.bar,.state,.step,.part,.plus,.sum,.item,.checking,.why,.email,.typed,.shotwrap,.counter,.app,.mail,.tally,.fcap,.fgrid,.timer,.dcard,.chathead,.msg,.chips,.stamp,.foot .note,.cta-foot";
  const words = (el) => (el.textContent.match(/\S+/g) || []).length;
  const f = (n) => n.toFixed(3) + "s";
  let STEP = 0.04; // seconds per typed letter
  const typed = [];
  const type = (t) => {
    for (const el of typed) {
      const n = Math.max(0, Math.min(el.__full.length, Math.floor((t - el.__t0) / STEP + 1e-6)));
      el.querySelector(".tx").textContent = el.__full.slice(0, n);
      el.querySelector(".rest").textContent = el.__full.slice(n);
    }
  };
  /* Counters climb fast and settle (an ease-out on the count); a timer
     (data-linear) ticks down one second at a time. */
  const counters = [];
  const count = (t) => {
    for (const el of counters) {
      const p = Math.max(0, Math.min(1, (t - el.__t0) / el.__dur));
      const v = el.__from + (el.__to - el.__from) * (el.__linear ? p : 1 - Math.pow(1 - p, 2.2));
      el.textContent = String(el.__linear ? Math.ceil(v - 1e-9) : Math.round(v)) + el.__suffix;
    }
  };

  const typeKeys = (ev, ty) => { for (let i = 0; i < ty.__full.length; i += 2) if (ty.__full[i] !== " ") ev(ty.__t0 + i * STEP, "key"); };
  window.__schedule = (voice) => {
    const events = [];
    if (voice) STEP = 0.03;
    const ev = (t, type, x) => events.push({ t: +t.toFixed(3), type, ...x });
    const scenes = [...document.querySelectorAll(".scene")];
    const out = [];
    let t = 0;
    scenes.forEach((sc, si) => {
      const last = si === scenes.length - 1;
      let parts = [...sc.querySelectorAll(PARTS)].filter((el) => el.textContent.trim() || el.querySelector("img,svg"));
      parts = parts.filter((el) => !parts.some((o) => o !== el && o.contains(el)));
      const start = t;
      let at = start + 0.3;
      let total = 0;
      let minEnd = 0;
      /* The end card arrives briskly and holds for a beat: it is read in a glance. */
      const stagger = sc.dataset.stagger ? +sc.dataset.stagger : last ? 0.45 : null;
      /* The hook is on screen, whole, from the first frame: the feed shows
         that frame before anyone taps, and a fade-in would start on a blank. */
      if (si === 0) {
        total = parts.reduce((sum, el) => sum + words(el), 0);
        if (voice) ev(0.02, "hook");
        const end = voice ? Math.max(1.8, 0.1 + voice[0] + 0.2) : sc.dataset.hold ? +sc.dataset.hold : 0.8 + total * 0.22;
        sc.style.animation = "sceneOut .3s ease-in " + f(end) + " forwards";
        out.push({ start: 0, end });
        t = end + 0.15;
        return;
      }
      const reveal = sc.classList.contains("reveal");
      ev(Math.max(0, start - 0.08), last ? "cta" : "whoosh");
      /* With narration, parts arrive across the first three quarters of the line,
         each in proportion to how much it has to say. */
      const D = voice ? voice[si] : 0;
      const W = Math.max(1, parts.reduce((sum, el) => sum + words(el), 0));
      let bars = 0;
      for (const el of parts) {
        const n = words(el);
        let extra = 0;
        /* Parts that pace themselves (typing, grids, emails) move the clock by
           their own length instead of by their word count. */
        let selfTimed = false;
        el.style.animation = "rise .6s cubic-bezier(.2,.75,.25,1) " + f(at) + " both";
        el.querySelectorAll(".fill,.meter span").forEach((b) => (b.style.animation = "grow .9s cubic-bezier(.3,.7,.2,1) " + f(at + 0.25) + " both"));

        if (el.matches(".ex,.checks li,.step,.item,.app,.dcard,.part,.email")) ev(at + 0.05, "pop");
        if (el.matches(".state")) ev(at + 0.3, el.classList.contains("good") ? "good" : el.classList.contains("bad") ? "bad" : "mid");
        if (el.matches(".shotwrap")) ev(at + 0.05, last ? "pop" : "reveal");
        if (el.matches(".msg")) ev(at + 0.05, "msg");
        if (el.matches(".display .b") && !last) ev(at + 0.02, "punch");
        if (el.matches(".mail")) ev(at + 0.05, "mail");
        if (el.matches(".bar")) ev(at + 0.2, "bar", { n: bars++ });

        // Typed lines: a block of their own, or inside a chat bubble.
        for (const ty of el.matches(".typed") ? [el] : [...el.querySelectorAll(".typed")]) {
          ty.__full = ty.querySelector(".tx").textContent;
          ty.__t0 = at + 0.3;
          typed.push(ty);
          typeKeys(ev, ty);
          const done = ty.__t0 + ty.__full.length * STEP;
          ty.querySelector(".caret").style.animation = "blink 1s step-end " + f(done) + " 3";
          extra = Math.max(extra, done - at);
          selfTimed = true;
        }
        if (el.matches(".typed")) el.style.animation = "appear .01s linear " + f(at) + " both";

        const s = el.classList.contains("strike") ? el.querySelector(".s") : null;
        if (s) { s.style.animation = "strike .5s cubic-bezier(.4,0,.2,1) " + f(at + 0.9) + " both"; extra = Math.max(extra, 1.1); ev(at + 0.9, "strike"); }

        // Big numbers and countdown timers. Rows below a counter keep arriving while it climbs.
        for (const num of el.querySelectorAll(".cnum")) {
          num.__from = +(num.dataset.from || 0);
          num.__to = +num.dataset.to;
          num.__suffix = num.dataset.suffix || "";
          num.__linear = !!num.dataset.linear;
          num.__t0 = at + 0.25;
          num.__dur = sc.dataset.count ? +sc.dataset.count : 3;
          counters.push(num);
          minEnd = Math.max(minEnd, num.__t0 + num.__dur + (num.__linear ? 0.5 : voice ? 0.6 : 1));
          if (num.__linear) { for (let k = 0; k < num.__dur; k++) ev(num.__t0 + k, "timer", { left: num.__dur - k }); ev(num.__t0 + num.__dur, "buzzer"); }
          else { ev(num.__t0, "count", { dur: num.__dur }); ev(num.__t0 + num.__dur, "ding"); }
        }

        // Grids of files and rows of chips pop in one by one.
        const pops = el.matches(".fgrid") ? [...el.querySelectorAll(".file")] : el.matches(".chips") ? [...el.querySelectorAll(".chip")] : [];
        if (pops.length) {
          const step = el.matches(".chips") ? 0.09 : Math.min(0.014, 1.6 / pops.length);
          if (el.matches(".chips")) pops.forEach((p, i) => ev(at + i * step, "chip", { good: p.classList.contains("good") }));
          else ev(at, "files", { n: pops.length, step });
          el.style.animation = "appear .01s linear " + f(at) + " both";
          pops.forEach((p, i) => (p.style.animation = "pop .3s cubic-bezier(.2,.8,.3,1.25) " + f(at + i * step) + " both"));
          extra = Math.max(extra, pops.length * step + 0.2);
          selfTimed = true;
        }

        // Highlighter strokes, one after another, once the card is in.
        const marks = [...el.querySelectorAll(".hlm")];
        marks.forEach((m, i) => (m.style.animation = "mark .45s cubic-bezier(.4,0,.2,1) " + f(at + 0.55 + i * 0.6) + " both"));
        marks.forEach((m, i) => ev(at + 0.55 + i * 0.6, "mark"));
        if (marks.length) extra = Math.max(extra, 0.55 + marks.length * 0.6);

        // On a revealed document, the numbered flags land one at a time.
        const flags = reveal ? [...el.querySelectorAll(".flag")] : [];
        flags.forEach((fl, i) => {
          const when = f(at + 0.55 + i * 0.65);
          ev(at + 0.6 + i * 0.65, "flag");
          fl.style.animation = "flagIn .35s ease-out " + when + " both";
          fl.querySelector("sup").style.animation = "pop .3s cubic-bezier(.2,.8,.3,1.25) " + when + " both";
        });
        if (flags.length) extra = Math.max(extra, 0.55 + flags.length * 0.65);

        // An email reads paragraph by paragraph.
        if (el.matches(".email")) {
          let a = at + 0.4;
          for (const p of el.querySelectorAll(".ebody p")) {
            p.style.animation = "rise .6s cubic-bezier(.2,.75,.25,1) " + f(a) + " both";
            a += voice ? Math.max(0.4, 0.85 * D * (words(p) / Math.max(1, words(el)))) : 0.35 + words(p) * 0.1;
          }
          extra = a - at;
          selfTimed = true;
        }

        if (el.matches(".stamp")) ev(at + 0.26, "stamp");
        if (el.matches(".stamp")) el.style.animation = "stamp .45s cubic-bezier(.2,.8,.3,1) " + f(at) + " both";

        at += (selfTimed ? 0.15 : voice ? Math.max(0.28, 0.72 * D * (n / W)) : stagger ?? 0.32 + Math.min(n, 40) * 0.075) + extra;
        total += n;
      }
      let hold = sc.dataset.hold ? +sc.dataset.hold : last ? 2.6 : Math.max(1.3, total * 0.13);
      if (voice) hold = last ? 1.3 : Math.min(hold, 0.55);
      const end = Math.max(at + hold, minEnd, voice ? start + 0.12 + D + (last ? 1.2 : 0.2) : 0);
      sc.style.animation = "sceneIn .45s ease-out " + f(start) + " both" + (last ? "" : ", sceneOut .3s ease-in " + f(end) + " forwards");
      out.push({ start, end });
      t = last ? end : end + 0.15;
    });
    document.body.offsetHeight;
    for (const a of document.getAnimations()) a.pause();
    type(0);
    count(0);
    return { duration: t, scenes: out, events };
  };

  /* Move to time t. Reports whether anything is moving between t0 and t. */
  window.__seek = async (t, t0) => {
    const ms = t * 1000, ms0 = t0 * 1000;
    let changed = t0 < 0;
    for (const a of document.getAnimations()) {
      if (!changed) {
        const { delay, duration, iterations } = a.effect.getTiming();
        const end = delay + duration * (iterations === Infinity ? 1e6 : iterations);
        if (delay <= ms && end > ms0) changed = true;
      }
      a.currentTime = ms;
    }
    for (const el of typed) if (t >= el.__t0 && t0 < el.__t0 + el.__full.length * STEP) changed = true;
    for (const el of counters) if (t >= el.__t0 && t0 < el.__t0 + el.__dur) changed = true;
    type(t);
    count(t);
    if (changed) await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), new Promise((r) => setTimeout(r, 120))]);
    return changed;
  };

  const enc = { chunks: [], desc: null, error: null, last: null };
  window.__startEncoder = async (w, h, fps) => {
    enc.fps = fps;
    enc.v = new VideoEncoder({
      output: (chunk, md) => {
        const b = new Uint8Array(chunk.byteLength);
        chunk.copyTo(b);
        enc.chunks.push({ key: chunk.type === "key", data: b });
        const d = md && md.decoderConfig && md.decoderConfig.description;
        if (d && !enc.desc) enc.desc = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0));
      },
      error: (e) => (enc.error = String(e)),
    });
    let cfg = { codec: "avc1.640028", width: w, height: h, bitrate: 8000000, framerate: fps, hardwareAcceleration: "prefer-software", avc: { format: "avc" } };
    if (!(await VideoEncoder.isConfigSupported(cfg)).supported) cfg = { ...cfg, codec: "avc1.42e028" };
    enc.v.configure(cfg);
    return cfg.codec;
  };
  const push = async (i) => {
    const fr = new VideoFrame(enc.last, { timestamp: Math.round((i * 1e6) / enc.fps), duration: Math.round(1e6 / enc.fps) });
    enc.v.encode(fr, { keyFrame: i % (enc.fps * 2) === 0 });
    fr.close();
    while (enc.v.encodeQueueSize > 3) await new Promise((r) => setTimeout(r, 4));
    return enc.error;
  };
  window.__encodeShot = async (b64, i) => {
    const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    if (enc.last) enc.last.close();
    enc.last = await createImageBitmap(new Blob([u], { type: "image/jpeg" }));
    return push(i);
  };
  window.__encodeSame = (i) => push(i);
  const toB64 = (u) => { let s = ""; for (let k = 0; k < u.length; k += 0x8000) s += String.fromCharCode.apply(null, u.subarray(k, k + 0x8000)); return btoa(s); };
  window.__finish = async () => {
    await enc.v.flush();
    enc.v.close();
    return { n: enc.chunks.length, desc: enc.desc ? toB64(enc.desc) : null, error: enc.error };
  };
  const aud = { chunks: [], desc: null, error: null };
  window.__startAudio = async () => {
    aud.a = new AudioEncoder({
      output: (chunk, md) => {
        const b = new Uint8Array(chunk.byteLength);
        chunk.copyTo(b);
        aud.chunks.push(b);
        const d = md && md.decoderConfig && md.decoderConfig.description;
        if (d && !aud.desc) aud.desc = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0));
      },
      error: (e) => (aud.error = String(e)),
    });
    aud.a.configure({ codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 });
  };
  window.__audio = async (b64, firstFrame) => {
    const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    const ad = new AudioData({ format: "s16", sampleRate: 48000, numberOfChannels: 2, numberOfFrames: u.length / 4, timestamp: Math.round((firstFrame * 1e6) / 48000), data: u });
    aud.a.encode(ad);
    ad.close();
    return aud.error;
  };
  window.__finishAudio = async () => { await aud.a.flush(); aud.a.close(); return { n: aud.chunks.length, desc: aud.desc ? toB64(aud.desc) : null, error: aud.error }; };
  window.__audioChunks = (a, b) => aud.chunks.slice(a, b).map(toB64);
  window.__chunks = (a, b) => enc.chunks.slice(a, b).map((c) => ({ key: c.key, b64: toB64(c.data) }));
})();`;

/* ------------------------------------------------------------------ */
/* MP4                                                                 */
/* ------------------------------------------------------------------ */

const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; };
const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16BE(n); return b; };
const zeros = (n) => Buffer.alloc(n);
const box = (type, parts) => {
  const body = Buffer.concat(parts);
  return Buffer.concat([u32(8 + body.length), Buffer.from(type, "latin1"), body]);
};
const fullBox = (type, version, flags, parts) => box(type, [u32((version << 24) | flags), ...parts]);
const MATRIX = Buffer.concat([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(u32));

/*
 * A video track and, with --sound, an AAC track, interleaved half a second at
 * a time, with the index (moov) before the data so players and upload previews
 * can start without reading to the end. The encoder makes no B-frames, so
 * decode order is display order and no composition offsets are needed.
 */
function mp4({ width, height, fps, samples, avcC, audio }) {
  const tracks = [{ kind: "vide", timescale: fps * 1000, delta: 1000, samples: samples.map((x) => x.data), per: Math.round(fps / 2) }];
  if (audio) tracks.push({ kind: "soun", timescale: audio.rate, delta: 1024, samples: audio.samples, per: Math.round(audio.rate / 2048), skip: audio.skip });
  const order = [];
  tracks.forEach((t, ti) => {
    t.chunks = [];
    for (let i = 0; i < t.samples.length; i += t.per) {
      const c = { ti, time: (i * t.delta) / t.timescale, samples: t.samples.slice(i, i + t.per) };
      t.chunks.push(c);
      order.push(c);
    }
  });
  order.sort((a, b) => a.time - b.time || a.ti - b.ti);
  const movieMs = Math.round((samples.length * 1000) / fps);
  const keys = samples.flatMap((x, i) => (x.key ? [i + 1] : []));
  const desc = (tag, parts) => { const b = Buffer.concat(parts); return Buffer.concat([Buffer.from([tag, 0x80, 0x80, 0x80, b.length]), b]); };
  const entry = (t) =>
    t.kind === "vide"
      ? box("avc1", [zeros(6), u16(1), zeros(16), u16(width), u16(height), u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(0x18), u16(0xffff), box("avcC", [avcC])])
      : box("mp4a", [zeros(6), u16(1), zeros(8), u16(2), u16(16), zeros(4), u32(audio.rate * 65536),
          fullBox("esds", 0, 0, [desc(3, [u16(2), Buffer.from([0]), desc(4, [Buffer.from([0x40, 0x15, 0, 0, 0]), u32(192000), u32(192000), desc(5, [audio.asc])]), desc(6, [Buffer.from([2])])])])]);
  const trak = (t, id) => {
    const n = t.samples.length;
    const runs = t.chunks.flatMap((c, i) => (i === 0 || c.samples.length !== t.chunks[i - 1].samples.length ? [[i + 1, c.samples.length]] : []));
    return box("trak", [
      fullBox("tkhd", 0, 3, [u32(0), u32(0), u32(id), u32(0), u32(movieMs), zeros(8), u16(0), u16(0), u16(t.kind === "soun" ? 0x100 : 0), u16(0), MATRIX, u32(t.kind === "vide" ? width * 65536 : 0), u32(t.kind === "vide" ? height * 65536 : 0)]),
      ...(t.skip ? [box("edts", [fullBox("elst", 0, 0, [u32(1), u32(movieMs), u32(t.skip), u16(1), u16(0)])])] : []),
      box("mdia", [
        fullBox("mdhd", 0, 0, [u32(0), u32(0), u32(t.timescale), u32(n * t.delta), u16(0x55c4), u16(0)]),
        fullBox("hdlr", 0, 0, [u32(0), Buffer.from(t.kind), zeros(12), Buffer.from(t.kind === "vide" ? "VideoHandler\0" : "SoundHandler\0", "latin1")]),
        box("minf", [
          t.kind === "vide" ? fullBox("vmhd", 0, 1, [u16(0), zeros(6)]) : fullBox("smhd", 0, 0, [u16(0), u16(0)]),
          box("dinf", [fullBox("dref", 0, 0, [u32(1), fullBox("url ", 0, 1, [])])]),
          box("stbl", [
            fullBox("stsd", 0, 0, [u32(1), entry(t)]),
            fullBox("stts", 0, 0, [u32(1), u32(n), u32(t.delta)]),
            ...(t.kind === "vide" ? [fullBox("stss", 0, 0, [u32(keys.length), ...keys.map(u32)])] : []),
            fullBox("stsc", 0, 0, [u32(runs.length), ...runs.flatMap(([first, per]) => [u32(first), u32(per), u32(1)])]),
            fullBox("stsz", 0, 0, [u32(0), u32(n), ...t.samples.map((x) => u32(x.length))]),
            fullBox("stco", 0, 0, [u32(t.chunks.length), ...t.chunks.map((c) => u32(c.offset ?? 0))]),
          ]),
        ]),
      ]),
    ]);
  };
  const ftyp = box("ftyp", [Buffer.from("isom"), u32(0x200), Buffer.from("isomiso2avc1mp41")]);
  const moov = () => box("moov", [fullBox("mvhd", 0, 0, [u32(0), u32(0), u32(1000), u32(movieMs), u32(0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(tracks.length + 1)]), ...tracks.map((t, i) => trak(t, i + 1))]);
  let at = ftyp.length + moov().length + 8;
  for (const c of order) { c.offset = at; for (const x of c.samples) at += x.length; }
  const data = Buffer.concat(order.flatMap((c) => c.samples));
  return Buffer.concat([ftyp, moov(), u32(8 + data.length), Buffer.from("mdat"), data]);
}

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

/* Mix the soundtrack (audio.py), then encode it to AAC with the browser. */
async function soundtrack(v, plan, seconds, voiceDir) {
  const dir = path.join(OUT, "audio");
  fs.mkdirSync(dir, { recursive: true });
  const wav = path.join(dir, `${pad2(v.n)}-${v.slug}${OUTNAME ? "-" + OUTNAME : ""}.wav`);
  const job = {
    music: process.argv.includes("--music"),
    duration: seconds, mood: VOICE[v.slug].mood, seed: v.n,
    voice: plan.scenes.map((sc, i) => ({ file: path.join(voiceDir, `${pad2(i)}.wav`), t: sc.start + (i === 0 ? 0.1 : 0.12) })),
    events: plan.events,
    scenes: plan.scenes.map((sc) => sc.start),
  };
  fs.writeFileSync(wav + ".job.json", JSON.stringify(job));
  const r = spawnSync(PYTHON, ["-I", path.join(HERE, "audio.py"), wav + ".job.json", wav], { encoding: "utf8", env: { ...process.env, PYTHONUTF8: "1" } });
  if (r.status !== 0) throw new Error(`audio for ${v.slug}: ${r.stderr}`);
  console.log("    sound: " + r.stdout.trim());
  const file = fs.readFileSync(wav);
  const pcm = file.subarray(file.indexOf("data") + 8);
  await evaluate("__startAudio()");
  for (let i = 0; i < pcm.length; i += 192000) {
    const err = await evaluate(`__audio("${pcm.subarray(i, i + 192000).toString("base64")}", ${i / 4})`);
    if (err) throw new Error("audio encoder: " + err);
  }
  const fin = await evaluate("__finishAudio()");
  if (fin.error || !fin.desc) throw new Error(`audio encoder: ${fin.error ?? "no config"}`);
  const chunks = [];
  for (let a = 0; a < fin.n; a += 400) for (const c of await evaluate(`__audioChunks(${a}, ${a + 400})`)) chunks.push(Buffer.from(c, "base64"));
  return { rate: 48000, asc: Buffer.from(fin.desc, "base64"), samples: chunks, skip: 0 };
}

async function renderVideo(v) {
  const t0 = Date.now();
  /* Per-scene pacing overrides: hold (seconds after the last part arrives),
     stagger (seconds between parts) and count (seconds a counter climbs). */
  const pacing = (s) => ["hold", "stagger", "count"].filter((k) => s[k] != null).map((k) => `data-${k}="${Number(s[k])}"`).join(" ");
  const html =
    v.scenes.map((s, i) => slideHtml(s, i, v.scenes).replace('<section class="slide ', `<section ${pacing(s)} class="slide scene ${v.brandAtEnd && i < v.scenes.length - 1 ? "nobrand " : ""}`)).join("") +
    `<script>${PAGE_JS}</script>`;
  const file = path.join(HTML_DIR, `video-${v.slug}.html`);
  fs.writeFileSync(file, page("tiktok", v.tint, html, { ...THEME, css: THEME.css + VIDEO_CSS }));
  await load(file, W, H, THEME);
  for (const f of await evaluate(FIT)) if (f.overflow) warnings.push(`video ${v.slug}: scene ${f.i + 1} overflows — shorten it.`);
  let voice = null;
  const voiceDir = path.join(OUT, "voice", v.slug);
  if (SOUND) {
    const durFile = path.join(voiceDir, "dur.json");
    if (!fs.existsSync(durFile)) throw new Error(`${v.slug} has no narration yet. Run: node marketing/make-voice.mjs ${v.slug}`);
    const dur = JSON.parse(fs.readFileSync(durFile, "utf8"));
    voice = v.scenes.map((_, i) => dur[pad2(i)]);
    if (voice.some((d) => !(d > 0)) || VOICE[v.slug]?.lines.length !== v.scenes.length) throw new Error(`${v.slug}: narration and scenes do not match.`);
  }
  const plan = await evaluate(`__schedule(${JSON.stringify(voice)})`);
  const frames = Math.ceil(plan.duration * FPS);
  fs.mkdirSync(path.join(VOUT, "check"), { recursive: true });
  fs.writeFileSync(path.join(VOUT, "check", `${pad2(v.n)}-${v.slug}.scenes.json`), JSON.stringify(plan.scenes));
  const name = `${pad2(v.n)}-${v.slug}`;

  // The cover: the first scene once everything on it has arrived.
  await evaluate(`__seek(${plan.scenes[0].end - 0.05}, -1)`);
  const cover = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: W, height: H, scale: 1 } });
  fs.writeFileSync(path.join(VOUT, `${name}-cover.png`), Buffer.from(cover.data, "base64"));

  await evaluate(`__startEncoder(${W}, ${H}, ${FPS})`);
  let shots = 0;
  for (let i = 0; i < frames; i++) {
    const changed = await evaluate(`__seek(${i / FPS}, ${i === 0 ? -1 : (i - 1) / FPS})`);
    let err;
    if (changed) {
      const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 92, clip: { x: 0, y: 0, width: W, height: H, scale: 1 } });
      err = await evaluate(`__encodeShot("${shot.data}", ${i})`);
      shots++;
    } else {
      err = await evaluate(`__encodeSame(${i})`);
    }
    if (err) throw new Error(`encoder: ${err}`);
  }
  const done = await evaluate("__finish()");
  if (done.error || !done.desc) throw new Error(`encoder: ${done.error ?? "no decoder config"}`);
  if (done.n !== frames) throw new Error(`encoder returned ${done.n} frames, expected ${frames}`);
  const samples = [];
  for (let a = 0; a < done.n; a += 90) {
    for (const c of await evaluate(`__chunks(${a}, ${a + 90})`)) samples.push({ key: c.key, data: Buffer.from(c.b64, "base64") });
  }
  if (!samples[0].key) throw new Error("first frame is not a keyframe");
  const audio = SOUND ? await soundtrack(v, plan, frames / FPS, voiceDir) : undefined;
  const out = mp4({ width: W, height: H, fps: FPS, samples, avcC: Buffer.from(done.desc, "base64"), audio });
  fs.writeFileSync(path.join(VOUT, `${name}.mp4`), out);
  console.log(`✓ ${name}.mp4  ${plan.duration.toFixed(1)}s, ${(out.length / 1e6).toFixed(1)} MB  (${shots}/${frames} frames drawn, ${Math.round((Date.now() - t0) / 1000)}s)`);
  console.log(`    scenes (s): ${plan.scenes.map((s) => (s.end - s.start).toFixed(1)).join(" · ")}`);
}

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const unknown = args.filter((a) => !VIDEOS.some((v) => v.slug === a));
if (unknown.length) {
  console.error(`Unknown: ${unknown.join(", ")}. Videos: ${VIDEOS.map((v) => v.slug).join(", ")}.`);
  process.exit(1);
}
fs.mkdirSync(HTML_DIR, { recursive: true });
fs.mkdirSync(VOUT, { recursive: true });
let child;
try {
  child = await connect();
  for (const v of VIDEOS) if (args.length === 0 || args.includes(v.slug)) await renderVideo(v);
} finally {
  disconnect(child);
}
if (warnings.length) {
  console.warn("\n" + warnings.map((w) => "! " + w).join("\n"));
  process.exitCode = 1;
}
