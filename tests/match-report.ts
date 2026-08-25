/**
 * Does the evidence control the conclusion?
 *
 *   npx tsx tests/match-report.ts
 *   npx tsx tests/match-report.ts --verbose
 *
 * Each fixture is a requirement and a CV where the right answer is not in
 * doubt — an eight-year Senior Backend Engineer against "6+ years of backend
 * engineering", a software engineer against "counterbalance forklift licence".
 * If the matcher gets those wrong, no amount of tuning on ambiguous cases
 * matters.
 *
 * The report prints the whole chain, because a wrong verdict can come from any
 * link in it: the requirement's label, the tokens it normalises to, the CV line
 * that was found, the strength assigned, and the sentence shown to the user.
 */

import { parseJob } from "../src/lib/parsing/job-parser";
import { parseCv } from "../src/lib/parsing/cv-parser";
import { scoreApplication } from "../src/lib/scoring/engine";
import { OBVIOUS_MATCHES } from "./fixtures/listings";

const VERBOSE = process.argv.includes("--verbose");

/** A minimal listing that states exactly one requirement. */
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

let pass = 0;
let fail = 0;
const failures: string[] = [];

console.log("REQUIREMENT -> EVIDENCE -> VERDICT\n" + "=".repeat(78) + "\n");

for (const fixture of OBVIOUS_MATCHES) {
  const job = parseJob(listingFor(fixture.requirement), null);
  const cv = parseCv(fixture.cv, "fixture.txt");
  const breakdown = scoreApplication(job, cv);

  // The row for the requirement under test — the listing states only one, but
  // the parser may split it, so take the strongest verdict it produced.
  const rank = { strong: 4, partial: 3, "needs-evidence": 2, weak: 1, missing: 0 };
  const row = [...breakdown.skillRows].sort((a, b) => rank[b.match] - rank[a.match])[0];

  if (!row) {
    fail++;
    failures.push(`${fixture.key}: the requirement produced no row at all`);
    console.log(`FAIL ${fixture.key}\n     no skill row was produced\n`);
    continue;
  }

  // "strong" and "partial" both mean the CV demonstrates it. "needs-evidence"
  // means claimed-but-not-shown, which for these fixtures is also wrong.
  const demonstrates = row.match === "strong" || row.match === "partial";
  const ok = fixture.expect === "strong" ? demonstrates : !demonstrates;

  if (ok) pass++;
  else {
    fail++;
    failures.push(
      `${fixture.key}: expected ${fixture.expect}, got "${row.match}" for "${row.skill}"`,
    );
  }

  console.log(`${ok ? "ok  " : "FAIL"} ${fixture.key}`);
  console.log(`     requirement : ${fixture.requirement}`);
  console.log(`     parsed as   : ${breakdown.skillRows.map((r) => r.skill).join(" | ")}`);
  console.log(`     verdict     : ${row.match}   (expected ${fixture.expect})`);
  console.log(`     evidence    : ${row.evidence}`);
  if (VERBOSE) {
    console.log(`     tokens      : ${(row.requirement.quote ?? "").slice(0, 70)}`);
    console.log(`     cv years    : ${cv.totalYears}`);
    console.log(`     cv roles    : ${cv.roles.map((r) => r.title).join(", ")}`);
    console.log(`     advice      : ${(row.advice ?? "").slice(0, 150)}`);
  }
  console.log(`     why it matters: ${fixture.why}`);
  console.log("");
}

console.log("=".repeat(78));
console.log(`${pass} correct, ${fail} wrong (of ${OBVIOUS_MATCHES.length})`);
if (failures.length) {
  console.log("\nWrong verdicts:");
  for (const f of failures) console.log(`  ${f}`);
  process.exit(1);
}
console.log("\nEvery obvious case was judged correctly.");
