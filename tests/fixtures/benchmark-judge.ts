/**
 * How a benchmark case is put to the engine — shared by the benchmark report
 * and the semantic-matching evaluation (evals/semantic), so both judge exactly
 * the same listing and CV.
 */

import { parseJob } from "../../src/lib/parsing/job-parser";
import { parseCv } from "../../src/lib/parsing/cv-parser";
import { scoreApplication } from "../../src/lib/scoring/engine";
import type { MatchStrength, ParsedCv, SkillMatchRow } from "../../src/lib/types";
import type { BenchCase, Verdict } from "./benchmark";

/** A one-requirement listing around the case's requirement. */
export function listingFor(requirement: string): string {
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

/** The engine's five strengths, reduced to the three verdicts a person acts on. */
export const VERDICT: Record<MatchStrength, Verdict> = {
  strong: "shown",
  partial: "shown",
  "needs-evidence": "listed",
  weak: "absent",
  missing: "absent",
};

const RANK: Record<MatchStrength, number> = { strong: 4, partial: 3, "needs-evidence": 2, weak: 1, missing: 0 };

export interface EngineVerdict {
  got: Verdict;
  /** The strongest row; a false proof on any row is a false proof. */
  row: SkillMatchRow | null;
  cv: ParsedCv;
}

/**
 * Run one case. The listing states one requirement, but the parser may split
 * it into several rows; the reader sees all of them, so the case is judged by
 * the strongest.
 */
export function engineVerdict(c: BenchCase): EngineVerdict {
  const job = parseJob(listingFor(c.requirement), null);
  const cv = parseCv(c.cv, "benchmark.txt");
  const rows = scoreApplication(job, cv).skillRows;
  const row = [...rows].sort((a, b) => RANK[b.match] - RANK[a.match])[0] ?? null;
  return { got: row ? VERDICT[row.match] : "absent", row, cv };
}

export function isCorrect(c: BenchCase, got: Verdict): boolean {
  return got === c.expect || (c.alsoOk ?? []).includes(got);
}

/** Said a role shows it, and it does not. */
export function isFalseProof(c: BenchCase, got: Verdict): boolean {
  return got === "shown" && c.expect !== "shown" && !(c.alsoOk ?? []).includes("shown");
}
