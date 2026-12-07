/**
 * How accurate is the X-Ray? Scored against human labels.
 *
 *   npx tsx tests/benchmark-report.ts            summary and every miss
 *   npx tsx tests/benchmark-report.ts --verbose  every case
 *
 * Runs each case in tests/fixtures/benchmark.ts through the real parser and
 * scorer, reduces the engine's five strengths to the three verdicts a person
 * acts on, and reports:
 *
 *   false proofs   the X-Ray said a role shows it, and it does not — must be 0
 *   shown recall   of what a role does show, how much the X-Ray found
 *   accuracy       verdicts that match the label (or an allowed alternative)
 *
 * broken down by kind of case and by field, so a change that helps nurses and
 * hurts engineers shows up as exactly that.
 *
 * Exits non-zero on any false proof, or if accuracy or recall fall below the
 * floors in the fixture file.
 */

import { parseJob } from "../src/lib/parsing/job-parser";
import { parseCv } from "../src/lib/parsing/cv-parser";
import { scoreApplication } from "../src/lib/scoring/engine";
import type { MatchStrength, SkillMatchRow } from "../src/lib/types";
import { BENCHMARK, BENCHMARK_FLOOR, HOLDOUT, type BenchCase, type Verdict } from "./fixtures/benchmark";

const VERBOSE = process.argv.includes("--verbose");

function listingFor(requirement: string): string {
  return [
    "Test Role",
    "Testbed Ltd — Remote",
    "",
    "Requirements",
    `- ${requirement}`,
    "",
    "Responsibilities",
    "- Do the work described above",
  ].join("\n");
}

const VERDICT: Record<MatchStrength, Verdict> = {
  strong: "shown",
  partial: "shown",
  "needs-evidence": "listed",
  weak: "absent",
  missing: "absent",
};

const RANK: Record<MatchStrength, number> = { strong: 4, partial: 3, "needs-evidence": 2, weak: 1, missing: 0 };

interface Outcome {
  c: BenchCase;
  got: Verdict;
  row: SkillMatchRow | null;
  ok: boolean;
  falseProof: boolean;
}

/**
 * Run one case. The listing states one requirement, but the parser may split
 * it into several rows; the reader sees all of them, so the case is judged by
 * the strongest — a false proof on any row is a false proof.
 */
export function judge(c: BenchCase): Outcome {
  const job = parseJob(listingFor(c.requirement), null);
  const parsed = parseCv(c.cv, "benchmark.txt");
  const rows = scoreApplication(job, parsed).skillRows;
  const row = [...rows].sort((a, b) => RANK[b.match] - RANK[a.match])[0] ?? null;
  const got: Verdict = row ? VERDICT[row.match] : "absent";
  const ok = got === c.expect || (c.alsoOk ?? []).includes(got);
  const falseProof = got === "shown" && c.expect !== "shown" && !(c.alsoOk ?? []).includes("shown");
  return { c, got, row, ok, falseProof };
}

function pct(n: number, d: number): string {
  return d ? `${Math.round((n / d) * 100)}%` : "—";
}

interface SetResult {
  problems: string[];
}

function report(label: string, cases: BenchCase[], floors: { accuracy: number; shownRecall: number }): SetResult {
  const outcomes = cases.map(judge);

  const falseProofs = outcomes.filter((o) => o.falseProof);
  const shownCases = outcomes.filter((o) => o.c.expect === "shown");
  const shownFound = shownCases.filter((o) => o.got === "shown");
  const correct = outcomes.filter((o) => o.ok);
  const accuracy = correct.length / outcomes.length;
  const shownRecall = shownCases.length ? shownFound.length / shownCases.length : 1;

  console.log(`\n${"#".repeat(72)}\n${label}\n${"#".repeat(72)}\n`);
  for (const o of outcomes) {
    if (!VERBOSE && o.ok) continue;
    const mark = o.falseProof ? "FALSE PROOF" : o.ok ? "ok" : "MISS";
    console.log(`${mark.padEnd(11)} ${o.c.key}  [${o.c.field} · ${o.c.kind}]`);
    console.log(`            requirement : ${o.c.requirement}`);
    console.log(`            verdict     : ${o.got}${o.row ? ` (${o.row.match}, row "${o.row.skill}")` : " (no row produced)"}   expected ${o.c.expect}`);
    if (o.row?.evidence) console.log(`            evidence    : ${o.row.evidence}`);
    console.log(`            why         : ${o.c.why}\n`);
  }

  const by = (key: (o: Outcome) => string) => {
    const groups = new Map<string, Outcome[]>();
    for (const o of outcomes) groups.set(key(o), [...(groups.get(key(o)) ?? []), o]);
    return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  };

  console.log("BY KIND");
  for (const [kind, group] of by((o) => o.c.kind)) {
    const right = group.filter((o) => o.ok).length;
    console.log(`  ${kind.padEnd(12)} ${String(right).padStart(2)}/${group.length}  ${pct(right, group.length).padStart(4)}`);
  }
  console.log(`cases          ${outcomes.length}`);
  console.log(`accuracy       ${pct(correct.length, outcomes.length)}  (floor ${Math.round(floors.accuracy * 100)}%)`);
  console.log(`shown recall   ${pct(shownFound.length, shownCases.length)}  (floor ${Math.round(floors.shownRecall * 100)}%)`);
  console.log(`false proofs   ${falseProofs.length}  (must be 0)`);

  const problems: string[] = [];
  if (falseProofs.length) problems.push(`${label}: ${falseProofs.length} false proof(s): ${falseProofs.map((o) => o.c.key).join(", ")}`);
  if (accuracy + 1e-9 < floors.accuracy) problems.push(`${label}: accuracy below floor`);
  if (shownRecall + 1e-9 < floors.shownRecall) problems.push(`${label}: shown recall below floor`);
  return { problems };
}

function main() {
  const tuned = report("TUNED SET — the cases the matcher was fixed against", BENCHMARK, {
    accuracy: BENCHMARK_FLOOR.accuracy,
    shownRecall: BENCHMARK_FLOOR.shownRecall,
  });
  const held = report("HELD-OUT SET — never used for tuning; the honest estimate", HOLDOUT, {
    accuracy: BENCHMARK_FLOOR.holdoutAccuracy,
    shownRecall: BENCHMARK_FLOOR.holdoutShownRecall,
  });
  const problems = [...tuned.problems, ...held.problems];
  if (problems.length) {
    console.log(`\nFAILED:\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log("\nNo false proofs on either set, and every floor held.");
}

main();
