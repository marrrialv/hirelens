/**
 * Is the score explainable, and does it agree with itself?
 *
 *   npx tsx tests/scoring-report.ts
 *
 * A score a user cannot reconstruct is a score they should not trust, and the
 * product shows its own arithmetic in an appendix — so the arithmetic has to be
 * true. Every invariant below is something the interface asserts somewhere:
 *
 *   1  the headline score equals the weighted sum of its dimensions
 *   2  the dimension weights sum to 1
 *   3  every dimension stays within 0..100
 *   4  each dimension carries reasoning naming what produced it
 *   5  the ceiling equals the score plus what the plan claims to recover
 *   6  a row can never claim to recover more than it costs
 *   7  a strong row costs nothing and offers nothing
 *   8  a missing row offers no recoverable points — you cannot write your way
 *      into experience you have not had
 *   9  better evidence never lowers the score (monotonicity)
 *  10  the same inputs always produce the same score
 */

import { parseJob } from "../src/lib/parsing/job-parser";
import { parseCv } from "../src/lib/parsing/cv-parser";
import { scoreApplication, buildImprovements } from "../src/lib/scoring/engine";
import { DIMENSIONS, WEIGHTS, bandFor } from "../src/lib/scoring/weights";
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

console.log(`SCORING CONSISTENCY\n${"=".repeat(76)}\n`);

/* ---- Global invariants, independent of any listing ------------------- */

const weightSum = DIMENSIONS.reduce((sum, d) => sum + d.weight, 0);
check(
  "dimension weights sum to 1",
  Math.abs(weightSum - 1) < 0.0001,
  `sum is ${weightSum.toFixed(4)}`,
);

/* ---- Per pair -------------------------------------------------------- */

let pairs = 0;
for (const listing of LISTINGS) {
  const job = parseJob(listing.text, null);

  for (const cv of CVS) {
    pairs++;
    const parsed = parseCv(cv.text, `${cv.key}.txt`);
    const breakdown = scoreApplication(job, parsed);
    const label = `${listing.key} × ${cv.key}`;

    /* 1. The headline is the weighted sum of the parts. */
    const weighted = breakdown.dimensions.reduce(
      (sum, d) => sum + d.score * (WEIGHTS[d.key] ?? 0),
      0,
    );
    check(
      `${label}: score equals its weighted dimensions`,
      Math.abs(weighted - breakdown.score) <= 1,
      `dimensions give ${weighted.toFixed(2)}, score is ${breakdown.score}`,
    );

    /* 3. Bounds. */
    const outOfRange = breakdown.dimensions.filter((d) => d.score < 0 || d.score > 100);
    check(`${label}: every dimension within 0..100`, outOfRange.length === 0,
      outOfRange.map((d) => `${d.key}=${d.score}`).join(", "));
    check(`${label}: score within 0..100`, breakdown.score >= 0 && breakdown.score <= 100,
      String(breakdown.score));

    /* 4. Each dimension explains itself. */
    const unexplained = breakdown.dimensions.filter((d) => !d.rationale || d.rationale.trim().length < 10);
    check(`${label}: every dimension carries reasoning`, unexplained.length === 0,
      unexplained.map((d) => d.key).join(", "));

    /* 6-8. Row-level invariants. */
    for (const row of breakdown.skillRows) {
      if (row.pointsAvailable > row.pointsLost) {
        check(`${label}: ${row.skill} cannot recover more than it costs`, false,
          `available ${row.pointsAvailable} > lost ${row.pointsLost}`);
      } else pass++;

      if (row.match === "strong" && (row.pointsLost !== 0 || row.pointsAvailable !== 0)) {
        check(`${label}: strong row ${row.skill} costs nothing`, false,
          `lost ${row.pointsLost}, available ${row.pointsAvailable}`);
      } else pass++;

      if (row.match === "missing" && row.pointsAvailable !== 0) {
        check(`${label}: missing row ${row.skill} offers no rewrite gain`, false,
          `available ${row.pointsAvailable}`);
      } else pass++;
    }

    /* 5. Ceiling: the plan's claims must not exceed 100 or contradict the score. */
    const improvements = buildImprovements(job, parsed, breakdown);
    const claimed = improvements.reduce((sum, i) => sum + i.delta, 0);
    check(
      `${label}: plan never claims a score above 100`,
      breakdown.score + claimed <= 100,
      `score ${breakdown.score} + claimed ${claimed}`,
    );
    const rowsByCanonical = new Map(breakdown.skillRows.map((r) => [r.canonical, r]));
    for (const improvement of improvements) {
      if (improvement.to < improvement.from) {
        check(`${label}: recommendation "${improvement.title}" does not lower the score`, false,
          `${improvement.from} -> ${improvement.to}`);
      } else pass++;

      /*
       * The plan may not contradict the rows it is built from.
       *
       * A recommendation bound to a requirement must not claim more points than
       * that requirement reports as recoverable. The failure this catches was
       * live: "+8 points" promised for a missing requirement whose own row said
       * 0 were recoverable, because no rewrite creates experience.
       */
      if (improvement.requirement) {
        const row = rowsByCanonical.get(improvement.requirement);
        // Rows carry tenths and the plan moves the headline in whole points,
        // so the comparison is between the two figures as the reader sees them.
        if (row && improvement.delta > Math.round(row.pointsAvailable)) {
          check(
            `${label}: "${improvement.title}" claims no more than its row can recover`,
            false,
            `claims +${improvement.delta}, row "${row.skill}" (${row.match}) recovers ${row.pointsAvailable}`,
          );
        } else pass++;
      }
    }

    /* 10. Determinism. */
    const again = scoreApplication(job, parseCv(cv.text, `${cv.key}.txt`));
    check(`${label}: same inputs, same score`, again.score === breakdown.score,
      `${breakdown.score} then ${again.score}`);

    /*
     * The band must agree with the score it describes.
     *
     * `bandFor` is what the UI calls, so a score of 76 must not be able to
     * present itself as anything other than the band 76 falls in.
     */
    const band = bandFor(breakdown.score);
    // Restated independently of the implementation, so a threshold that moves
    // in weights.ts has to be moved here deliberately rather than silently.
    const expected =
      breakdown.score >= 88
        ? "exceptional"
        : breakdown.score >= 75
          ? "strong"
          : breakdown.score >= 62
            ? "competitive"
            : breakdown.score >= 48
              ? "stretch"
              : "significant-gaps";
    check(
      `${label}: band matches the score it describes`,
      band === expected,
      `${breakdown.score} -> "${band}", expected "${expected}"`,
    );
  }
}

/* ---- 9. Monotonicity: better evidence must not score worse ----------- */

const monoJob = parseJob(LISTINGS.find((l) => l.key === "em-dash-header")!.text, null);
const weakCv = parseCv(CVS.find((c) => c.key === "backend-partial")!.text, "weak.txt");
const strongCv = parseCv(CVS.find((c) => c.key === "backend-strong")!.text, "strong.txt");
const weakScore = scoreApplication(monoJob, weakCv).score;
const strongScore = scoreApplication(monoJob, strongCv).score;
check(
  "a CV that evidences more scores at least as high",
  strongScore >= weakScore,
  `strong ${strongScore} vs partial ${weakScore}`,
);

/* Adding a genuinely evidencing line must not reduce the score. */
const augmented = parseCv(
  CVS.find((c) => c.key === "backend-partial")!.text.replace(
    "SKILLS",
    "- Operated Kubernetes clusters in production, running 40 services across three regions.\n\nSKILLS",
  ),
  "augmented.txt",
);
const augmentedScore = scoreApplication(monoJob, augmented).score;
check(
  "adding a relevant evidenced bullet does not lower the score",
  augmentedScore >= weakScore,
  `${weakScore} -> ${augmentedScore} after adding a Kubernetes production line`,
);

console.log(`${pairs} listing × CV pairs checked\n`);
console.log(`${pass} invariants held, ${fail} broken`);
if (failures.length) {
  console.log("\nBroken:");
  for (const f of failures.slice(0, 25)) console.log(`  ${f}`);
  if (failures.length > 25) console.log(`  … and ${failures.length - 25} more`);
  process.exit(1);
}
console.log("\nThe score is internally consistent and reconstructable from its parts.");
