/**
 * Does the specificity guard actually catch vagueness?
 *
 * A guard that never fires is indistinguishable from one that does not work.
 * These rows are deliberately bad in one way each; every one must be rejected.
 */
import { findViolations } from "../src/lib/analysis/specificity";
import type { SkillMatchRow } from "../src/lib/types";

const base: SkillMatchRow = {
  skill: "Kubernetes",
  canonical: "kubernetes",
  importance: "required",
  match: "needs-evidence",
  evidence: "Listed in your skills section only",
  requirement: { source: "listing", quote: "Production experience with Kubernetes", locator: "Requirements" },
  candidateEvidence: [],
  relatedEvidence: [],
  assessment: "Claimed, not demonstrated",
  gap: "No role bullet mentions it",
  strengthNow: 4,
  strengthPotential: 8,
  pointsAvailable: 6,
  pointsLost: 9,
  effortMinutes: 15,
  contributions: [],
  advice: "Your CV lists Kubernetes in the skills section only. Move it into the role where you used it.",
};

const cases: { name: string; row: SkillMatchRow; mustFail: boolean }[] = [
  { name: "a good row passes", row: base, mustFail: false },
  { name: "no quoted listing line", row: { ...base, requirement: { ...base.requirement, quote: "" } }, mustFail: true },
  { name: "says nothing about the CV at all", row: { ...base, evidence: "", assessment: "" }, mustFail: true },
  { name: "costs nothing and gains nothing", row: { ...base, pointsAvailable: 0, pointsLost: 0 }, mustFail: true },
  { name: "advice that names nothing", row: { ...base, advice: "Improve this area of your CV where possible." }, mustFail: true },
  { name: "advice too short to act on", row: { ...base, advice: "Add more." }, mustFail: true },
  { name: "a strong row needs no advice", row: { ...base, match: "strong", advice: null, pointsAvailable: 0, pointsLost: 0, effortMinutes: null }, mustFail: false },
];

let pass = 0, fail = 0;
for (const c of cases) {
  const violations = findViolations({ improvements: [], skillRows: [c.row], questions: [] });
  const caught = violations.length > 0;
  const ok = caught === c.mustFail;
  if (ok) pass++; else fail++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${c.name}${caught ? ` → ${violations[0].reason}` : ""}`);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
