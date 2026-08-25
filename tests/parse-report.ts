/**
 * What the parser actually produced, before anything is scored.
 *
 *   npx tsx tests/parse-report.ts            # summary + failures
 *   npx tsx tests/parse-report.ts --verbose  # every requirement for every listing
 *   npx tsx tests/parse-report.ts <key>      # one listing, in full
 *
 * This is the instrument, not the fix. Every parsing bug so far has been found
 * by looking at one listing and inferring a rule; this looks at all of them at
 * once so a change that fixes robotics and breaks nursing is visible
 * immediately.
 */

import { parseJob } from "../src/lib/parsing/job-parser";
import { UNKNOWN_COMPANY } from "../src/lib/types";
import { LISTINGS } from "./fixtures/listings";

const args = process.argv.slice(2);
const VERBOSE = args.includes("--verbose");
const ONLY = args.find((a) => !a.startsWith("--"));

const listings = ONLY ? LISTINGS.filter((l) => l.key === ONLY) : LISTINGS;
if (!listings.length) {
  console.error(`No fixture matching "${ONLY}". Keys: ${LISTINGS.map((l) => l.key).join(", ")}`);
  process.exit(1);
}

let companyPass = 0;
let companyFail = 0;
let requirementPass = 0;
let requirementFail = 0;
const problems: string[] = [];

const pad = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s.padEnd(n));

console.log("PARSED OUTPUT, BEFORE SCORING\n" + "=".repeat(78) + "\n");

for (const fixture of listings) {
  const job = parseJob(fixture.text, null);
  const got = job.company === UNKNOWN_COMPANY ? null : job.company;
  const want = fixture.expectedCompany;
  const companyOk = got === want;

  if (companyOk) companyPass++;
  else {
    companyFail++;
    problems.push(
      `[company] ${fixture.key}: expected ${want === null ? "(none)" : `"${want}"`}, got ${got === null ? "(none)" : `"${got}"`}`,
    );
  }

  const labels = job.requirements.map((r) => r.label);
  const lower = labels.map((l) => l.toLowerCase());

  const missing = fixture.mustInclude.filter(
    (needle) => !lower.some((l) => l.includes(needle.toLowerCase())),
  );
  const leaked = fixture.mustExclude.filter((needle) =>
    lower.some((l) => l.includes(needle.toLowerCase())),
  );

  if (!missing.length && !leaked.length) requirementPass++;
  else {
    requirementFail++;
    for (const m of missing) problems.push(`[requirement missing] ${fixture.key}: "${m}"`);
    for (const l of leaked) problems.push(`[non-requirement leaked] ${fixture.key}: "${l}"`);
  }

  const status = companyOk && !missing.length && !leaked.length ? "ok  " : "FAIL";
  console.log(
    `${status} ${pad(fixture.key, 24)} ${pad(fixture.industry, 13)} company: ${got === null ? "(none)" : got}`,
  );
  console.log(
    `     title: ${job.title}   ·   ${job.requirements.filter((r) => r.importance === "required").length} required, ${job.requirements.filter((r) => r.importance === "preferred").length} preferred   ·   ${job.responsibilities.length} responsibilities`,
  );
  if (job.warnings?.length) {
    for (const w of job.warnings) console.log(`     warning: ${w}`);
  }

  if (VERBOSE || ONLY) {
    console.log("     requirements:");
    for (const r of job.requirements) {
      console.log(`       ${r.importance === "required" ? "REQ " : "pref"}  ${r.label}`);
    }
    if (job.responsibilities.length) {
      console.log("     responsibilities:");
      for (const r of job.responsibilities.slice(0, 6)) {
        console.log(`       -  ${r.slice(0, 88)}`);
      }
    }
  }
  console.log("");
}

console.log("=".repeat(78));
console.log(
  `company:      ${companyPass} correct, ${companyFail} wrong  (of ${listings.length})`,
);
console.log(
  `requirements: ${requirementPass} clean,   ${requirementFail} with problems  (of ${listings.length})`,
);

if (problems.length) {
  console.log("\nProblems:");
  for (const p of problems) console.log(`  ${p}`);
  process.exit(1);
}
console.log("\nAll fixtures parsed as expected.");
