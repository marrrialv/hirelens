/*
 * Which animations are real, and which are class names that resolve to
 * nothing?
 *
 * `.stack-in` read its delay from `--stagger-index` and nothing in the
 * codebase ever set that variable, so every card it was applied to
 * animated at zero delay for months. A class that resolves to nothing
 * fails exactly like a working one: silently, and only in the way it
 * looks. This is the check that would have caught it.
 *
 * Three questions:
 *   1. Is every animation class used in TSX actually defined in CSS?
 *   2. Is every @keyframes in CSS actually reachable?
 *   3. Does every custom property an animation reads get set anywhere?
 *
 *   node scripts/audit-motion.mjs
 */
import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.argv[2] || process.cwd();
const CSS = path.join(ROOT, "src/app/globals.css");

async function walk(dir, out = []) {
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name === ".next") continue;
      await walk(p, out);
    } else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

/* Strip comments first. A comment that *explains* why a keyframe was
   deleted still contains its name, and a scanner that reads comments
   reports the deletion as dead code — which is exactly backwards. */
const css = (await fs.readFile(CSS, "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");
const files = await walk(path.join(ROOT, "src"));
const sources = await Promise.all(files.map((f) => fs.readFile(f, "utf8").then((t) => [f, t])));

/* Every class the stylesheet defines with an `animation:` of its own. */
const defined = new Set();
for (const m of css.matchAll(/\.([a-zA-Z][\w-]*)[^{}]*\{[^}]*animation:/g)) defined.add(m[1]);

/* Every @keyframes name, and every name an `animation:` actually uses. */
const keyframes = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]));
/* A keyframe can be reached four ways, and an audit that only knows one
   of them invents dead code: the `animation:` shorthand, the
   `animation-name:` longhand, an inline style object in TSX, and the
   React `animationName` property. */
/* A declaration can list several animations, comma-separated
   (`animation: coach-breathe 5.5s …, coach-spin 18s …`). Reading only the
   first name reported every later one as dead, so every word of every
   entry is collected; the ones that are not keyframe names ("infinite",
   "ease-out") simply never match one. */
const words = (value) => value.match(/[a-zA-Z][\w-]*/g) ?? [];
const usedFrames = new Set([
  ...[...css.matchAll(/animation:\s*([^;{}]+)/g)].flatMap((m) => words(m[1])),
  ...[...css.matchAll(/animation-name:\s*([^;{}]+)/g)].flatMap((m) => words(m[1])),
]);

/* Every custom property an animation reads, and every one anything sets. */
const readVars = new Set();
for (const m of css.matchAll(/animation[^;]*var\(\s*(--[\w-]+)/g)) readVars.add(m[1]);
for (const m of css.matchAll(/animation-delay:[^;]*var\(\s*(--[\w-]+)/g)) readVars.add(m[1]);
const setVars = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
for (const [, t] of sources) {
  for (const m of t.matchAll(/(--[\w-]+)\s*["']?\s*:/g)) setVars.add(m[1]);
  for (const m of t.matchAll(/\[(--[\w-]+):/g)) setVars.add(m[1]);
  /* Inline styles in components reach keyframes too. */
  for (const m of t.matchAll(/animation:\s*["'`]\s*([\w-]+)/g)) usedFrames.add(m[1]);
  for (const m of t.matchAll(/animationName:\s*["'`]\s*([\w-]+)/g)) usedFrames.add(m[1]);
}

/* Class names used in TSX that look like animation classes. */
const CANDIDATES = [...defined, "stack-in", "route-enter", "meter-fill", "meter-rise", "grain", "float", "stagger", "pressable", "reveal"];
const usedInTsx = new Map();
for (const [f, t] of sources) {
  for (const name of CANDIDATES) {
    const re = new RegExp("[\"'`\\s]" + name.replace(/[-]/g, "\\-") + "[\"'`\\s]");
    if (re.test(t)) usedInTsx.set(name, (usedInTsx.get(name) || []).concat(path.relative(ROOT, f)));
  }
}

const problems = [];

for (const [name, where] of usedInTsx) {
  if (!defined.has(name) && !css.includes("." + name)) {
    problems.push(`class .${name} is used in ${where.length} file(s) and is NOT in globals.css — ${where[0]}`);
  }
}
for (const k of keyframes) {
  if (!usedFrames.has(k)) problems.push(`@keyframes ${k} is defined and never used by any animation:`);
}
for (const v of readVars) {
  if (!setVars.has(v)) problems.push(`animation reads ${v} and nothing ever sets it — the animation runs at its fallback`);
}

console.log(`${defined.size} animated classes, ${keyframes.size} keyframes, ${readVars.size} animation variables.\n`);
if (!problems.length) console.log("Every animation class resolves, every keyframe is reached, every variable is set.");
else for (const p of problems) console.log("  " + p);
console.log(`\n${problems.length} problem(s).`);
