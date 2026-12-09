/**
 * Whose work is it, and is it finished? Scored against human labels.
 *
 *   npx tsx tests/attribution-report.ts            summary and every miss
 *   npx tsx tests/attribution-report.ts --verbose  every case
 *
 * Runs tests/fixtures/attribution.ts through the real parser and scorer.
 *
 *   false proofs   shown, when the CV gives the work to someone else, or only
 *                  saw it, or has not finished it — must be 0
 *   over-credited  a strong proof where the line only says they helped or
 *                  their team did it — must be 0
 *   missed proofs  their own work, not shown
 *
 * The practice set is held to all three. The check set was written with it,
 * before the rules, and is never tuned on: it is held to the floors in
 * ATTRIBUTION_FLOOR, which only move up.
 */

import { ATTRIBUTION_CHECK, ATTRIBUTION_PRACTICE, type AttributionCase } from "./fixtures/attribution";
import { engineVerdict, isCorrect, isFalseProof } from "./fixtures/benchmark-judge";

const VERBOSE = process.argv.includes("--verbose");

/**
 * Floors for the check set, set from its first run with the rules
 * (2026-12-09): 21 of 22, no false proofs. The one miss is not about
 * attribution — "ACCA qualified, 2020" in a certifications list is read as
 * named rather than held — and is left for a separate fix so this set stays
 * untuned.
 */
export const ATTRIBUTION_FLOOR = {
  checkAccuracy: 21,
  checkFalseProofs: 0,
};

interface Tally {
  cases: number;
  correct: number;
  falseProofs: string[];
  overCredited: string[];
  missed: string[];
}

function run(label: string, cases: AttributionCase[]): Tally {
  const tally: Tally = { cases: cases.length, correct: 0, falseProofs: [], overCredited: [], missed: [] };
  console.log(`\n${"#".repeat(72)}\n${label}\n${"#".repeat(72)}\n`);
  for (const c of cases) {
    const { got, row } = engineVerdict(c);
    const strength = row?.match ?? "missing";
    const falseProof = isFalseProof(c, got);
    const overCredited = !falseProof && Boolean(c.strengths) && got === "shown" && !c.strengths!.includes(strength);
    const missed = c.expect === "shown" && got !== "shown" && !(c.alsoOk ?? []).includes(got);
    const ok = isCorrect(c, got) && !overCredited;
    if (ok) tally.correct++;
    if (falseProof) tally.falseProofs.push(c.key);
    if (overCredited) tally.overCredited.push(c.key);
    if (missed) tally.missed.push(c.key);
    if (!VERBOSE && ok) continue;
    const mark = falseProof ? "FALSE PROOF" : overCredited ? "OVER" : ok ? "ok" : "MISS";
    console.log(`${mark.padEnd(11)} ${c.key}  [${c.field}]`);
    console.log(`            requirement : ${c.requirement}`);
    console.log(`            verdict     : ${got} (${strength}${row ? `, row "${row.skill}"` : ", no row"})   expected ${c.expect}${c.strengths ? ` as ${c.strengths.join("/")}` : ""}`);
    if (row?.assessment) console.log(`            assessment  : ${row.assessment}`);
    if (row?.evidence) console.log(`            evidence    : ${row.evidence}`);
    console.log(`            why         : ${c.why}\n`);
  }
  console.log(`cases          ${tally.cases}`);
  console.log(`accuracy       ${tally.correct}/${tally.cases}`);
  console.log(`false proofs   ${tally.falseProofs.length}${tally.falseProofs.length ? `  ${tally.falseProofs.join(", ")}` : ""}`);
  console.log(`over-credited  ${tally.overCredited.length}${tally.overCredited.length ? `  ${tally.overCredited.join(", ")}` : ""}`);
  console.log(`missed proofs  ${tally.missed.length}${tally.missed.length ? `  ${tally.missed.join(", ")}` : ""}`);
  return tally;
}

function main() {
  const practice = run("PRACTICE SET — the attribution rules are written against these", ATTRIBUTION_PRACTICE);
  const check = run("CHECK SET — written before the rules, never tuned on", ATTRIBUTION_CHECK);

  const problems: string[] = [];
  if (practice.falseProofs.length) problems.push(`practice: ${practice.falseProofs.length} false proof(s)`);
  if (practice.overCredited.length) problems.push(`practice: ${practice.overCredited.length} over-credited`);
  if (practice.correct < practice.cases) problems.push(`practice: ${practice.cases - practice.correct} wrong`);
  if (check.correct < ATTRIBUTION_FLOOR.checkAccuracy) problems.push(`check: accuracy ${check.correct} below floor ${ATTRIBUTION_FLOOR.checkAccuracy}`);
  if (check.falseProofs.length > ATTRIBUTION_FLOOR.checkFalseProofs) problems.push(`check: ${check.falseProofs.length} false proofs, above ${ATTRIBUTION_FLOOR.checkFalseProofs}`);
  if (problems.length) {
    console.log(`\nFAILED:\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log("\nPractice set clean; check set at or above its floors.");
}

main();
