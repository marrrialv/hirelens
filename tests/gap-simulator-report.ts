/**
 * The career gap simulator (src/lib/gap-simulator.ts).
 *
 *   npx tsx --conditions=react-server tests/gap-simulator-report.ts
 *
 * Its promise is that every figure is the engine's own: the "before" is what
 * the X-Ray says today, the "after" is the X-Ray re-run with one requirement
 * taken as shown, and nothing is ever written.
 */

import { parseCv } from "../src/lib/parsing/cv-parser";
import { runAnalysis } from "../src/lib/analysis/run";
import { scoreApplication, type MatchResult } from "../src/lib/scoring/engine";
import { careerDnaFrom, demandKey } from "../src/lib/career-dna";
import { simulateGaps } from "../src/lib/gap-simulator";
import { careerDemo } from "../src/lib/demo/landing";
import type { AnalysisResult, JobRequirement } from "../src/lib/types";

let pass = 0;
let fail = 0;
const failures: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  if (ok) pass++;
  else {
    fail++;
    failures.push(detail ? `${name} — ${detail}` : name);
  }
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && detail ? `\n     ${detail}` : ""}`);
}

const CV = `Sam Rivera
Support Team Lead

EXPERIENCE

Support Team Lead, Northwind — Jan 2021 to Present
- Led a team of 8 support agents, cutting first-response time 30%.
- Resolved 60 tickets a day in Freshdesk with a 96% satisfaction score.

Customer Service Advisor, Halcyon Retail — Mar 2017 to Dec 2020
- Handled 40 customer complaints a day by phone and live chat.

SKILLS
Excel, Spanish (fluent)
`;

function listing(title: string, company: string, requirements: string[]): string {
  return [title, `${company} — Remote`, "", "Requirements", ...requirements.map((r) => `- ${r}`), "", "Responsibilities", "- Run the support team day to day"].join("\n");
}

async function run(id: string, createdAt: string, title: string, company: string, requirements: string[]): Promise<AnalysisResult> {
  return {
    ...(await runAnalysis({ id, userId: "u", cv: parseCv(CV, "sam.txt"), jobText: listing(title, company, requirements), sourceUrl: null, useModel: false })),
    createdAt,
  };
}

async function main() {
  const cv = parseCv(CV, "sam.txt");
  const analyses = [
    await run("a1", "2026-11-01T10:00:00.000Z", "Support Manager", "Juniper", [
      "Experience managing a team",
      "Experience with Salesforce",
      "Experience with SQL",
    ]),
    await run("a2", "2026-11-15T10:00:00.000Z", "Head of Support", "Vantage", [
      "People management experience",
      "Experience with Salesforce",
      "Fluent Spanish",
    ]),
    await run("a3", "2026-12-01T10:00:00.000Z", "Support Lead", "Halo", ["Experience handling customer complaints"]),
  ];
  const before = analyses.map((a) => a.score);
  const dna = careerDnaFrom(cv, analyses);
  const sim = simulateGaps(cv, analyses, dna.demand);

  check("every checked job is re-scored", sim.simulated === 3);

  const salesforce = sim.gaps.find((gap) => /salesforce/i.test(gap.label));
  check("Salesforce, missing in two jobs, is simulated across both", salesforce?.jobs.length === 2, salesforce ? `${salesforce.jobs.length} jobs` : sim.gaps.map((g) => g.label).join(", "));
  check("it is reported as missing from the CV", salesforce?.kind === "missing");
  check("a job that does not ask for it is left out", !salesforce?.jobs.some((job) => job.analysisId === "a3"));

  const baselineMatches = sim.gaps.every((gap) =>
    gap.jobs.every((job) => job.before === analyses.find((a) => a.id === job.analysisId)?.score),
  );
  check("with the CV unchanged, “before” is exactly the X-Ray's score", baselineMatches);

  check("closing a gap never lowers a score", sim.gaps.every((gap) => gap.jobs.every((job) => job.after >= job.before)));
  check("every gap shown changes something", sim.gaps.every((gap) => gap.averageGain > 0));

  const spanish = sim.gaps.find((gap) => /spanish/i.test(gap.label));
  check("Spanish, listed but not shown, is simulated as a quick fix", spanish?.kind === "listed", spanish ? spanish.kind : sim.gaps.map((g) => `${g.label}:${g.kind}`).join(", "));

  /* The assumed requirement really is the only thing that changed. */
  const vantage = analyses[1];
  const salesforceKey = salesforce?.key ?? "";
  const assume = (r: JobRequirement) => demandKey(r.label, r.canonical) === salesforceKey;
  const assumed = scoreApplication(vantage.job, cv, { assume });
  const assumedRow = assumed.skillRows.find((row) => /salesforce/i.test(row.skill));
  const plain = scoreApplication(vantage.job, cv);
  const others = assumed.skillRows
    .filter((row) => row !== assumedRow)
    .every((row) => plain.skillRows.find((p) => p.skill === row.skill)?.match === row.match);
  check("the simulated requirement is taken as shown", assumedRow?.match === "strong");
  check("no other requirement's verdict moves", others);

  /*
   * Reused classifications are a cache, never a second opinion: a re-score
   * that reuses the baseline's rows must equal one that classifies afresh,
   * row for row — including the row a simulation changed and then reverted.
   */
  const classified = new Map<JobRequirement, MatchResult>();
  const reusedSame = analyses.every((analysis) => {
    const fresh = scoreApplication(analysis.job, cv);
    scoreApplication(analysis.job, cv, { classified });
    scoreApplication(analysis.job, cv, { assume, classified });
    const reused = scoreApplication(analysis.job, cv, { classified });
    return JSON.stringify(reused) === JSON.stringify(fresh);
  });
  check("reusing classifications changes no figure and no row", reusedSame);
  const simulatedFresh = scoreApplication(vantage.job, cv, { assume });
  const simulatedReused = scoreApplication(vantage.job, cv, { assume, classified });
  check("a simulated score is the same with or without reuse", simulatedFresh.score === simulatedReused.score);

  const again = simulateGaps(cv, analyses, dna.demand);
  check("the simulation is deterministic", JSON.stringify(again) === JSON.stringify(sim));
  check("nothing is written: stored scores are untouched", analyses.every((a, i) => a.score === before[i]));

  if (sim.together) {
    check("closing the top gaps together never lowers the average", sim.together.after >= sim.together.before, JSON.stringify(sim.together));
    check(
      "the combined figures are whole points, like every score",
      Number.isInteger(sim.together.before) && Number.isInteger(sim.together.after),
      JSON.stringify(sim.together),
    );
  } else {
    check("closing the top gaps together is offered when several gaps exist", sim.gaps.length < 2);
  }

  /*
   * The landing page shows this simulator on the sample person. Its section
   * renders nothing when there is no gap to show, and it prints an average
   * beside the two scores it averages, so both are held here.
   */
  const demo = await careerDemo();
  check("landing: the sample person has skills proven and gaps to pick", demo.proven.length === 3 && demo.gaps.length >= 3);
  check(
    "landing: the average shown is the average of the scores shown",
    demo.together?.before === Math.round(demo.jobs.reduce((sum, job) => sum + job.score, 0) / demo.jobs.length),
    JSON.stringify({ jobs: demo.jobs.map((job) => job.score), together: demo.together }),
  );
  check(
    "landing: every gap raises at least one of the jobs shown",
    demo.gaps.every((gap) => demo.jobs.some((job) => (gap.after[job.id] ?? 0) > job.score)),
  );
  check("landing: one gap is on the CV but not shown", demo.gaps.some((gap) => gap.kind === "listed"));

  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) {
    console.log("\nFailures:\n  " + failures.join("\n  "));
    process.exit(1);
  }
}

main();
