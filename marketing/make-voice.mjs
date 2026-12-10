#!/usr/bin/env node
/**
 * Read every narration line out loud and save it as a WAV.
 *
 *   node marketing/make-voice.mjs                 all videos
 *   node marketing/make-voice.mjs cv-points ...   just the ones named
 *
 * Output: marketing/out/voice/<slug>/00.wav …, dur.json (seconds per line).
 *
 * The voice is Fenrir (am_fenrir) at about 1.25×, from Kokoro-82M (Apache 2.0). It
 * runs on this computer through the Lemo-Opuscar library's voice tool
 * (core/tts/tts.py, MIT), so nothing is uploaded. Lines that have not changed
 * since the last run are kept.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VOICE } from "./voice-content.mjs";

export const NARRATOR = { voice: "am_fenrir", speed: 1.25, lang: "en-us" };
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const LIB = process.env.LEMO_OPUSCAR_HOME ?? path.join(os.homedir(), "lemo-opuscar");
export const PYTHON = path.join(LIB, ".venv", "Scripts", "python.exe");
export const VOICE_OUT = path.join(HERE, "out", "voice");

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const todo = Object.keys(VOICE).filter((s) => !args.length || args.includes(s));
for (const slug of todo) {
  const dir = path.join(VOICE_OUT, slug);
  fs.mkdirSync(dir, { recursive: true });
  /* A line is read whole, so the voice can rise and fall across it. (Reading it
     sentence by sentence was tried and measured: flatter and faster.) Lines
     differ very slightly in pace. */
  const lines = VOICE[slug].lines.map((text, i) => ({ id: String(i).padStart(2, "0"), text, ...NARRATOR, speed: +((VOICE[slug].slow?.includes(i) ? 1.1 : NARRATOR.speed - (VOICE[slug].mood === "calm" ? 0.12 : 0)) + [0, -0.02, 0.01, -0.01, 0.02][(i * 3) % 5]).toFixed(3) }));
  const want = JSON.stringify(lines, null, 1);
  const linesFile = path.join(dir, "lines.json");
  if (fs.existsSync(path.join(dir, "dur.json")) && fs.existsSync(linesFile) && fs.readFileSync(linesFile, "utf8") === want) {
    console.log(`= ${slug} (unchanged)`);
    continue;
  }
  for (const f of fs.readdirSync(dir)) if (f.endsWith(".wav")) fs.rmSync(path.join(dir, f));
  fs.writeFileSync(linesFile, want);
  fs.rmSync(path.join(dir, "dur.json"), { force: true });
  const r = spawnSync(PYTHON, ["-I", path.join(LIB, "core", "tts", "tts.py"), linesFile, dir], { encoding: "utf8", env: { ...process.env, PYTHONUTF8: "1" } });
  if (r.status !== 0) throw new Error(`${slug}: ${r.stderr || r.stdout}`);
  const dur = JSON.parse(fs.readFileSync(path.join(dir, "dur.json"), "utf8"));
  console.log(`✓ ${slug}: ${VOICE[slug].lines.length} lines, ${Object.values(dur).reduce((a, b) => a + b, 0).toFixed(1)}s`);
}
