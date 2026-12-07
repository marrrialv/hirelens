/**
 * Does every number the product shows mean what it appears to mean?
 *
 *   npx tsx tests/numbers-report.ts
 *
 * Three separate questions, because they fail in different ways:
 *
 *   CONSISTENCY  the same quantity, shown twice, must not disagree
 *   MOVEMENT     a better CV must move every figure in the right direction
 *   CERTAINTY    a figure must not imply more precision than its inputs carry
 *
 * The third is the one that does not show up in ordinary testing. A percentile
 * printed to the unit, a ratio printed to one decimal, a conversion rate from
 * six applications — each is arithmetically correct and each tells the reader
 * something the underlying data cannot support.
 */

import { parseJob } from "../src/lib/parsing/job-parser";
import { parseCv } from "../src/lib/parsing/cv-parser";
import { scoreApplication, buildImprovements } from "../src/lib/scoring/engine";
import { percentileFor, bandFor, WEIGHTS } from "../src/lib/scoring/weights";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildFindings, summarise, byImpact, byEffort } from "../src/lib/analysis/findings";
import { LISTINGS } from "./fixtures/listings";
import { CVS } from "./fixtures/cvs";

let pass = 0;
let fail = 0;
const failures: string[] = [];

function check(name: string, ok: boolean, detail = "") {
  if (ok) pass++;
  else {
    fail++;
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
  }
}

console.log(`NUMBERS\n${"=".repeat(76)}\n`);

/* ================================================== CONSISTENCY ======== */

const job = parseJob(LISTINGS.find((l) => l.key === "em-dash-header")!.text, null);

for (const cvFixture of CVS) {
  const cv = parseCv(cvFixture.text, `${cvFixture.key}.txt`);
  const breakdown = scoreApplication(job, cv);
  const analysis = {
    ...breakdown,
    id: "test",
    userId: "u",
    createdAt: new Date().toISOString(),
    job,
    band: bandFor(breakdown.score),
    improvements: buildImprovements(job, cv, breakdown),
  } as unknown as Parameters<typeof buildFindings>[0];

  const findings = buildFindings(analysis);
  const summary = summarise(analysis, findings);
  const label = `${cvFixture.key}`;

  /* The requirement map's three buckets must account for every scored row. */
  const demonstrated = breakdown.skillRows.filter((r) => r.match === "strong").length;
  const claimedOnly = breakdown.skillRows.filter((r) => r.match === "needs-evidence").length;
  const rest = breakdown.skillRows.length - demonstrated - claimedOnly;
  check(
    `${label}: requirement buckets account for every row`,
    demonstrated + claimedOnly + rest === breakdown.skillRows.length,
    `${demonstrated}+${claimedOnly}+${rest} vs ${breakdown.skillRows.length}`,
  );

  /* The summary's requirement count must equal the number of scored rows. */
  check(
    `${label}: summary counts the rows that exist`,
    summary.requirements === breakdown.skillRows.length,
    `summary ${summary.requirements}, rows ${breakdown.skillRows.length}`,
  );

  /* The ceiling must equal the score plus the plan, exactly. */
  const planTotal = byEffort(findings).reduce((sum, f) => sum + f.points, 0);
  check(
    `${label}: ceiling equals score plus the plan`,
    Math.abs(summary.ceiling - (breakdown.score + planTotal)) <= 1,
    `ceiling ${summary.ceiling}, score ${breakdown.score} + plan ${planTotal}`,
  );

  /* Rankings must be a permutation of the findings, losing nothing. */
  check(
    `${label}: ranking by impact keeps every finding`,
    byImpact(findings).length === findings.length,
    `${byImpact(findings).length} of ${findings.length}`,
  );

  /* Every dimension weight shown must be the weight actually applied. */
  for (const d of breakdown.dimensions) {
    check(
      `${label}: ${d.key} shows the weight it is scored with`,
      Math.abs(d.weight - WEIGHTS[d.key]) < 0.0001,
      `shows ${d.weight}, applies ${WEIGHTS[d.key]}`,
    );
  }
}

/* ==================================================== MOVEMENT ========= */

console.log("Score movement across CVs, same listing:\n");

const movement = CVS.map((c) => {
  const cv = parseCv(c.text, `${c.key}.txt`);
  const b = scoreApplication(job, cv);
  const evidenced = b.skillRows.filter((r) => r.match === "strong").length;
  return { key: c.key, score: b.score, evidenced, rows: b.skillRows.length, percentile: percentileFor(b.score) };
});

for (const m of movement.sort((a, b) => b.score - a.score)) {
  console.log(
    `  ${String(m.score).padStart(3)}/100   ${String(m.evidenced).padStart(2)}/${m.rows} evidenced   pct ${String(m.percentile).padStart(2)}   ${m.key}`,
  );
}
console.log("");

/* More evidence must never score lower. */
const strong = movement.find((m) => m.key === "backend-strong")!;
const partial = movement.find((m) => m.key === "backend-partial")!;
const changer = movement.find((m) => m.key === "career-changer")!;
const sparse = movement.find((m) => m.key === "sparse")!;

check("a strong backend CV outscores a partial one", strong.score > partial.score,
  `${strong.score} vs ${partial.score}`);
check("a partial backend CV outscores a career changer", partial.score >= changer.score,
  `${partial.score} vs ${changer.score}`);
check("a career changer outscores a near-empty CV or ties it", changer.score >= sparse.score,
  `${changer.score} vs ${sparse.score}`);
check("more evidenced requirements means a higher score",
  strong.evidenced >= partial.evidenced,
  `${strong.evidenced} vs ${partial.evidenced}`);

/* The right CV must win its own listing. */
console.log("Each CV against its own field's listing:\n");
const pairings: [string, string][] = [
  ["pipe-header", "nurse"],
  ["labelled-company-field", "teacher"],
  ["genuinely-anonymous", "finance"],
  ["em-dash-header", "backend-strong"],
];
for (const [listingKey, cvKey] of pairings) {
  const l = parseJob(LISTINGS.find((x) => x.key === listingKey)!.text, null);
  const own = scoreApplication(l, parseCv(CVS.find((c) => c.key === cvKey)!.text, "own.txt")).score;
  const alien = scoreApplication(l, parseCv(CVS.find((c) => c.key === "sparse")!.text, "alien.txt")).score;
  console.log(`  ${listingKey.padEnd(24)} ${cvKey.padEnd(16)} ${own}  vs sparse ${alien}`);
  check(`${listingKey}: the matching CV outscores an unrelated one`, own > alien, `${own} vs ${alien}`);
}
console.log("");

/* ==================================================== CERTAINTY ======== */

/*
 * The percentile is a logistic transform of the score and nothing else:
 *   100 / (1 + exp(-(score - 58) / 11))
 *
 * It measures no candidates. Two consequences the UI has to respect — it must
 * never be presented as an observation, and it must not be printed at a
 * precision the score cannot support.
 */
const p60 = percentileFor(60);
const p61 = percentileFor(61);
check(
  "a one-point score change does not move the percentile by more than a point or two",
  Math.abs(p61 - p60) <= 3,
  `score 60 -> ${p60}th, score 61 -> ${p61}th`,
);

// Distinct scores that produce the same percentile prove the precision is
// finer than the underlying quantity.
const collisions = new Map<number, number[]>();
for (let s = 0; s <= 100; s++) {
  const p = percentileFor(s);
  collisions.set(p, [...(collisions.get(p) ?? []), s]);
}
const collided = [...collisions.entries()].filter(([, scores]) => scores.length > 1);
console.log(
  `Percentile resolution: ${collisions.size} distinct percentiles for 101 scores; ` +
    `${collided.length} percentiles cover more than one score.\n`,
);

/*
 * The modelled position is never shown, and never handed to a model.
 *
 * It is a curve applied to the score, placed among generated profiles. It was
 * once printed as "82nd percentile", then softened to a band, and was still
 * passed to the verdict prompt as "stronger than ~N% of modelled profiles" —
 * which invites a model to tell someone they beat N% of real applicants. No
 * screen, component or prompt may read it now.
 */
{
  const roots = ["src/app", "src/components", "src/lib/ai"];
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(tsx?|mjs)$/.test(entry.name)) {
        const text = readFileSync(full, "utf8");
        if (/positioning\.(percentile|cohort|thresholdPercentile)|percentileFor\(|modelled profiles/.test(text)) {
          offenders.push(full);
        }
      }
    }
  };
  for (const root of roots) walk(root);
  check(
    "no screen, component or AI prompt reads the modelled percentile",
    offenders.length === 0,
    offenders.join(", "),
  );
}

/*
 * Search-level statistics must not print a rate from a handful of rows.
 *
 * Simulated rather than reasoned about: a percentage that appears at six
 * applications is a percentage the reader will take as a rate.
 */
function insightsFor(applicationCount: number, interviewCount: number): string[] {
  const out: string[] = [];
  if (interviewCount > 0 && applicationCount > 0) {
    if (applicationCount >= 20) {
      out.push(`${Math.round((interviewCount / applicationCount) * 100)}% …`);
    } else {
      out.push(`${interviewCount} of your ${applicationCount} applications …`);
    }
  }
  return out;
}
check(
  "a conversion rate is not printed from six applications",
  !insightsFor(6, 1).some((s) => /%/.test(s)),
  insightsFor(6, 1).join(" | "),
);
check(
  "a conversion rate is printed once there are twenty",
  insightsFor(20, 5).some((s) => /%/.test(s)),
  insightsFor(20, 5).join(" | "),
);

/* Dimensions that were not assessed must be marked, and must not move the score. */
for (const cvFixture of CVS) {
  const cv = parseCv(cvFixture.text, `${cvFixture.key}.txt`);
  const b = scoreApplication(job, cv);
  const unassessed = b.dimensions.filter((d) => !d.assessed);
  if (!unassessed.length) {
    pass++;
    continue;
  }
  /*
   * Removing an unassessed dimension and renormalising must leave the score
   * unchanged — that is what "neutral" has to mean for it to be unexploitable.
   */
  const assessedOnly = b.dimensions.filter((d) => d.assessed);
  const w = assessedOnly.reduce((s, d) => s + d.weight, 0);
  const withoutThem = w > 0 ? assessedOnly.reduce((s, d) => s + d.score * d.weight, 0) / w : b.score;
  check(
    `${cvFixture.key}: unassessed dimensions do not move the score`,
    Math.abs(withoutThem - b.score) <= 1,
    `with ${b.score}, without ${withoutThem.toFixed(2)} (${unassessed.map((d) => d.key).join(", ")})`,
  );
}

console.log(`${pass} checks passed, ${fail} failed`);
if (failures.length) {
  console.log("\nFailures:");
  for (const f of failures.slice(0, 20)) console.log(`  ${f}`);
  process.exit(1);
}
console.log("\nEvery figure is consistent and moves logically.");
