#!/usr/bin/env node
/**
 * Copy the finished posts into OneDrive, one folder per posting day, so they
 * can be posted from an iPad or phone.
 *
 *   node marketing/export-ipad.mjs                 → C:\Users\<you>\OneDrive\HireLens posts
 *   node marketing/export-ipad.mjs "D:\somewhere"  → that folder instead
 *
 * The posting order is read from the calendar table in PLAYBOOK.md, and each
 * post's caption, hashtags and sound from PLAYBOOK.md (carousels) and
 * VIDEO-SCRIPTS.md (videos). Change those, re-render, and run this again: the
 * export is rebuilt from scratch.
 *
 * It only ever deletes a folder it made itself (one holding its marker file).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CAROUSELS } from "./content.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "out");
const DEST = process.argv[2] ?? path.join(os.homedir(), "OneDrive", "HireLens posts");
const MARKER = ".hirelens-export";
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const playbook = fs.readFileSync(path.join(HERE, "PLAYBOOK.md"), "utf8");
const scripts = fs.readFileSync(path.join(HERE, "VIDEO-SCRIPTS.md"), "utf8");

/* Windows and OneDrive refuse : ? * " < > | / \ in names. */
const safe = (s) => s.replace(/[:?*"<>|/\\]+/g, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "");
const human = (slug) =>
  (slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, " "))
    .replace(/\bcv\b/gi, "CV")
    .replace(/\bgoldman sachs\b/i, "Goldman Sachs")
    .replace(/\bjp morgan\b/i, "J.P. Morgan")
    .replace(/\bmckinsey\b/i, "McKinsey");
const quote = (block) => block.split("\n").map((l) => l.replace(/^>\s?/, "")).join(" ").replace(/\s+/g, " ").trim();

/* ---------------------------------------------------------- captions --- */

const carouselCaptions = {};
for (const m of playbook.matchAll(/^\*\*([a-z0-9-]+)\*\*\n((?:>.*\n?)+)\n`([^`]+)`(?: · IG add `([^`]+)`)?/gm)) {
  carouselCaptions[m[1]] = { caption: quote(m[2]), tags: m[3], igExtra: m[4] ?? "" };
}

const videoCaptions = {};
for (const m of scripts.matchAll(/^\*\*(\d+) · ([^*]+)\*\*[^\n]*\n((?:>.*\n?)+)\n`([^`]+)`/gm)) {
  videoCaptions[+m[1]] = { title: m[2].trim(), caption: quote(m[3]), tags: m[4] };
}
const videoRows = {};
for (const m of scripts.matchAll(/^\| (\d+) \| `([^`]+\.mp4)` \| (.+?) \| (.+?) \|$/gm)) {
  videoRows[+m[1]] = { file: m[2], about: m[3].replace(/\*\*/g, ""), sound: m[4] };
}

/* ---------------------------------------------------------- calendar --- */

const weeks = [...playbook.matchAll(/^\| \*\*Week (\d+)\*\* \|(.+)\|$/gm)].map((m) => ({
  week: +m[1],
  cells: m[2].split("|").map((c) => c.trim()),
}));
if (!weeks.length) throw new Error("Could not find the calendar table in PLAYBOOK.md.");

/* --------------------------------------------------------------- copy --- */

if (fs.existsSync(DEST)) {
  if (!fs.existsSync(path.join(DEST, MARKER))) {
    throw new Error(`"${DEST}" already exists and was not made by this script, so it was left alone. Pass another folder.`);
  }
  fs.rmSync(DEST, { recursive: true, force: true });
}
fs.mkdirSync(DEST, { recursive: true });
fs.writeFileSync(path.join(DEST, MARKER), "Made by marketing/export-ipad.mjs. Safe to delete; it is rebuilt on every export.\n");

const copyDir = (from, to) => {
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(from).sort()) fs.copyFileSync(path.join(from, f), path.join(to, f));
};
const written = { carousels: 0, videos: 0, films: 0, notes: 0, files: 0 };
const calendar = [];

for (const { week, cells } of weeks) {
  const weekDir = path.join(DEST, `Week ${week}`);
  cells.forEach((cell, d) => {
    const star = cell.includes("★");
    const text = cell.replace("★", "").trim();
    const where = star ? "TikTok and Instagram" : "TikTok only (Instagram gets five a week)";
    const head = `Week ${week} · ${DAYS[d]}\nPost on: ${where}\n`;
    let m;

    if ((m = text.match(/^🖼 ([a-z0-9-]+)/)) && CAROUSELS.some((c) => c.slug === m[1])) {
      const slug = m[1];
      const dir = path.join(weekDir, safe(`${d + 1} ${DAYS[d]} - Carousel - ${human(slug)}`));
      copyDir(path.join(OUT, "instagram", slug), path.join(dir, "Instagram (4x5)"));
      copyDir(path.join(OUT, "tiktok", slug), path.join(dir, "TikTok (9x16)"));
      const c = carouselCaptions[slug];
      fs.writeFileSync(
        path.join(dir, "caption.txt"),
        `${head}\nCAPTION\n${c?.caption ?? "(see PLAYBOOK.md)"}\n\nHASHTAGS, TIKTOK\n${c?.tags ?? ""}\n\nHASHTAGS, INSTAGRAM\n${[c?.tags, c?.igExtra].filter(Boolean).join(" ")}\n\n` +
          `HOW\nUpload the slides in order (01, 02, 03…). TikTok: use the 9x16 folder as a photo post and add a quiet sound. Instagram: use the 4x5 folder.\n`,
      );
      written.carousels++;
      calendar.push(`Week ${week} ${DAYS[d]}: carousel, ${human(slug)}${star ? " (+ Instagram)" : ""}`);
    } else if ((m = text.match(/^🎬 (\d+)/))) {
      const n = +m[1];
      const row = videoRows[n];
      const cap = videoCaptions[n];
      if (!row) throw new Error(`Video ${n} is in the calendar but not in the table in VIDEO-SCRIPTS.md.`);
      const dir = path.join(weekDir, safe(`${d + 1} ${DAYS[d]} - Video ${n} - ${cap?.title ?? row.about}`));
      fs.mkdirSync(dir, { recursive: true });
      const withSound = fs.existsSync(path.join(OUT, "videos-sound", row.file));
      fs.copyFileSync(path.join(OUT, withSound ? "videos-sound" : "videos", row.file), path.join(dir, row.file));
      const cover = row.file.replace(/\.mp4$/, "-cover.png");
      if (fs.existsSync(path.join(OUT, "videos", cover))) fs.copyFileSync(path.join(OUT, "videos", cover), path.join(dir, "cover (Instagram Reel).png"));
      fs.writeFileSync(
        path.join(dir, "caption.txt"),
        `${head}\nCAPTION\n${cap?.caption ?? row.about}\n\nHASHTAGS\n${cap?.tags ?? ""}\n\nSOUND\n${withSound ? "Narration and sound effects are already in the video, with no music. Optional: add a sound in the app at low volume." : "Add one in the app: " + row.sound}\n\n` +
          `HOW\nUpload the MP4 to TikTok and Instagram Reels. On TikTok, turn on Content disclosure → Your brand. On Instagram, upload the cover PNG as the Reel cover.\n`,
      );
      written.videos++;
      calendar.push(`Week ${week} ${DAYS[d]}: video ${n}, ${cap?.title ?? row.about}${star ? " (+ Instagram)" : ""}`);
    } else if ((m = text.match(/^🎥 ([AB])\s*·?\s*(.*)$/))) {
      const letter = m[1];
      const dir = path.join(weekDir, safe(`${d + 1} ${DAYS[d]} - Film yourself ${letter} - ${m[2]}`));
      fs.mkdirSync(dir, { recursive: true });
      const covers = fs.readdirSync(path.join(OUT, "video-covers")).sort();
      const cover = covers[letter === "A" ? 0 : 1];
      if (cover) fs.copyFileSync(path.join(OUT, "video-covers", cover), path.join(dir, "cover.png"));
      fs.writeFileSync(
        path.join(dir, "what-to-do.txt"),
        `${head}\nThis one you film yourself, for real. The script, caption and hashtags are in\nGuides/VIDEO-SCRIPTS.md, under "Film these yourself", ${letter}.\nUse cover.png as the first frame (TikTok) or the Reel cover (Instagram).\n`,
      );
      written.films++;
      calendar.push(`Week ${week} ${DAYS[d]}: film it yourself, ${letter} · ${m[2]}${star ? " (+ Instagram)" : ""}`);
    } else {
      // A slot with nothing to copy: a repost or a reply. Listed, not foldered.
      written.notes++;
      calendar.push(`Week ${week} ${DAYS[d]}: ${text.replace(/^🖼 |^🎬 /, "")}${star ? " (+ Instagram)" : ""}`);
    }
  });
}

/* ------------------------------------------------------------- extras --- */

const guides = path.join(DEST, "Guides");
fs.mkdirSync(guides, { recursive: true });
fs.copyFileSync(path.join(HERE, "PLAYBOOK.md"), path.join(guides, "PLAYBOOK.md"));
fs.copyFileSync(path.join(HERE, "VIDEO-SCRIPTS.md"), path.join(guides, "VIDEO-SCRIPTS.md"));
fs.copyFileSync(path.join(OUT, "profile-picture.png"), path.join(DEST, "Profile picture.png"));
/* The launch film is not on the calendar; it goes in a folder of its own (see launch/README.md). */
for (const [file, name] of [["meet-hirelens.mp4", "Meet HireLens - wide (16x9).mp4"], ["meet-hirelens-vertical.mp4", "Meet HireLens - vertical (9x16).mp4"]]) {
  const from = path.join(OUT, "launch", file), dir = path.join(DEST, "Launch film - Meet HireLens");
  if (!fs.existsSync(from)) continue;
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(from, path.join(dir, name));
}
fs.writeFileSync(
  path.join(DEST, "Calendar.txt"),
  `HireLens posts: what to post each day\n\nEach day with something to post has its own folder under Week 1 … Week ${weeks.length}.\nOpen it, save the files to Photos, and copy the caption from caption.txt.\n\n${calendar.join("\n")}\n`,
);

const count = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(dir, e.name)) : 1), 0);
const size = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
console.log(`✓ ${written.carousels} carousels, ${written.videos} videos, ${written.films} film-yourself covers, ${written.notes} reminder-only days`);
console.log(`  ${count(DEST)} files, ${(size(DEST) / 1e6).toFixed(0)} MB → ${DEST}`);
const missing = [
  ...CAROUSELS.filter((c) => !carouselCaptions[c.slug]).map((c) => `caption for carousel ${c.slug}`),
  ...Object.keys(videoRows).filter((n) => !videoCaptions[n]).map((n) => `caption for video ${n}`),
];
if (missing.length) console.warn("! missing: " + missing.join(", "));
