/**
 * The whole pipeline on the case that started this.
 *
 *   npx tsx tests/e2e-report.ts
 *
 * An eight-year Senior Backend Engineer against the listing that produced
 * "Unknown company", scored "What we offer" as a failed requirement, dropped a
 * required requirement without saying so, and told the candidate their backend
 * experience was "adjacent".
 *
 * Also asserts the invariant that was being violated silently: **every parsed
 * requirement must produce exactly one scored row.** A requirement that is
 * extracted and then never scored is invisible to the user and to every count
 * on the page.
 */

import { parseJob } from "../src/lib/parsing/job-parser";
import { parseCv } from "../src/lib/parsing/cv-parser";
import { scoreApplication, buildImprovements } from "../src/lib/scoring/engine";
import { LISTINGS } from "./fixtures/listings";

const CV = `Audit Tester
Senior Backend Engineer | Remote

EXPERIENCE

Senior Backend Engineer, Northwind Systems — Jan 2021 to Present
- Rebuilt the payments ledger service in Go, cutting p99 latency from 840ms to 120ms across 40M daily transactions.
- Led migration of 60 microservices from EC2 to Kubernetes, reducing infrastructure spend by 32%.
- Designed an idempotency layer that eliminated duplicate charge incidents entirely over 18 months.
- Owned on-call rotation for the payments domain; cut Sev1 incidents from 11 to 2 per quarter.

Backend Engineer, Halcyon Data — Jun 2018 to Dec 2020
- Built a streaming ETL pipeline in Python and Kafka processing 2TB per day.
- Introduced contract testing across 12 services, reducing integration failures by 45%.

SKILLS
Go, Python, PostgreSQL, Kafka, Kubernetes, Docker, AWS, Terraform, gRPC, Redis, distributed systems, API design

EDUCATION
BSc Computer Science, University of Manchester, 2018`;

let failures = 0;
const note = (ok: boolean, message: string) => {
  if (!ok) failures++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${message}`);
};

const listing = LISTINGS.find((l) => l.key === "em-dash-header")!;
const job = parseJob(listing.text, null);
const cv = parseCv(CV, "audit.txt");
const breakdown = scoreApplication(job, cv);

console.log("END-TO-END: the case that started this\n" + "=".repeat(70));
console.log(`\ncompany : ${job.company}`);
console.log(`title   : ${job.title}`);
console.log(`cv      : ${cv.totalYears} years, ${cv.roles.length} roles`);
console.log(`score   : ${breakdown.score}/100\n`);

console.log("checks:");
note(job.company === "Acme Robotics", `company reads "${job.company}" (was "Unknown company")`);
note(
  !(job.warnings ?? []).some((w) => /not stated in the text/i.test(w)),
  "no false claim that the employer was not named",
);
note(
  !job.requirements.some((r) => /what we offer|compensation|holiday|equity/i.test(r.label)),
  "no benefits copy scored as a requirement",
);

/*
 * The invariant: every *hard* requirement produces exactly one scored row.
 *
 * Dispositions are excluded from scoring by design — no reading of a CV
 * establishes "works well under pressure" — so they are allowed to have no row.
 * Anything else disappearing is a silent drop, which is how "event-driven
 * architecture" went missing: the soft-trait pattern matched the prefix `drive`
 * inside "driven", classified a technical requirement as a personality trait,
 * and deleted it from the analysis entirely.
 */
const rowCanonicals = new Set(breakdown.skillRows.map((r) => r.canonical));
const hard = job.requirements.filter((r) => r.kind !== "soft");
const unscored = hard.filter((r) => !rowCanonicals.has(r.canonical));
note(
  unscored.length === 0,
  `every hard requirement is scored (${hard.length} hard, ${breakdown.skillRows.length} rows)` +
    (unscored.length ? ` — unscored: ${unscored.map((r) => r.label).join(", ")}` : ""),
);

/* Technical requirements must never be classified as dispositions. */
const misclassified = job.requirements.filter(
  (r) =>
    r.kind === "soft" &&
    /\b(?:architecture|design|development|systems?|driven|pipeline|platform|database)\b/i.test(
      r.label,
    ),
);
note(
  misclassified.length === 0,
  "no technical requirement is classified as a personality trait" +
    (misclassified.length ? ` — ${misclassified.map((r) => r.label).join(", ")}` : ""),
);

/* The experience verdict. */
const backend = breakdown.skillRows.find((r) => /backend|engineering/i.test(r.skill));
if (!backend) {
  note(false, "a backend-experience row exists");
} else {
  note(
    backend.match === "strong" || backend.match === "partial",
    `backend experience judged "${backend.match}" for an 8-year Senior Backend Engineer (was "weak")`,
  );
}

/* Recommendations must be about the requirement they are filed under. */
const improvements = buildImprovements(job, cv, breakdown);
const byCanonical = new Map(breakdown.skillRows.map((r) => [r.canonical, r]));
let misfiled = 0;
for (const improvement of improvements) {
  if (!improvement.requirement) continue;
  const row = byCanonical.get(improvement.requirement);
  if (!row) {
    misfiled++;
    continue;
  }
  if (!`${improvement.title} ${improvement.action}`.toLowerCase().includes(row.skill.toLowerCase())) {
    misfiled++;
  }
}
note(misfiled === 0, `every recommendation names the requirement it is filed under (${improvements.length} checked)`);

console.log("\nrequirement verdicts:");
for (const row of breakdown.skillRows) {
  console.log(`  ${row.importance === "required" ? "REQ " : "pref"}  ${row.match.padEnd(15)} ${row.skill}`);
}

console.log("\n" + "=".repeat(70));
if (failures) {
  console.log(`${failures} check(s) failed.`);
  process.exit(1);
}
console.log("All checks passed.");
