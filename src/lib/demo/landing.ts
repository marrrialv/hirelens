import "server-only";
import { getExampleAnalysis } from "./example";
import { DEMO_CV, DEMO_JOB_SECONDARY } from "./fixtures";
import { DEMO_ANALYSIS_SECONDARY_ID, DEMO_USER_ID } from "./seed";
import { parseCv } from "@/lib/parsing/cv-parser";
import { runAnalysis } from "@/lib/analysis/run";
import { careerDnaFrom } from "@/lib/career-dna";
import { simulateGaps, type GapImpact } from "@/lib/gap-simulator";
import type { MatchStrength } from "@/lib/types";
import { evaluateAnswer, pickFollowUp } from "@/lib/interview/evaluate";
import { DIMENSION_LABEL } from "@/lib/interview/debrief";

/**
 * What the landing page's demonstrations show, taken from a real X-Ray.
 *
 * The demos on the landing page do not illustrate the product with numbers
 * someone wrote for a slide: they replay the engine's own output for the
 * sample CV against the sample Stripe listing — the same analysis the
 * Example page shows in full. The rows, the CV lines, the score, the
 * rewrites and the interview question are all read from it here.
 */

export type DemoStatus = "strong" | "partial" | "listed" | "missing";

/** A sample answer to the sample job's first question, as the coach scores it. */
export interface PracticeDemo {
  question: string;
  answer: string;
  overall: number;
  scores: { key: string; label: string; value: number }[];
  strength: string | null;
  improvement: string | null;
  followUp: string | null;
}

export interface LandingDemo {
  company: string;
  role: string;
  score: number;
  /** The requirement rows the live X-Ray steps through, in display order:
   *  the skill checked, and the CV line that shows it, if any. */
  rows: { id: string; requirement: string; status: DemoStatus; evidence: string | null }[];
  /** The whole report's tally, for the line under the result. */
  totals: { requirements: number; strong: number; partial: number; missing: number; nice: number };
  /** Real rewrites of real CV lines, with what only the user can supply. */
  fixes: { before: string; after: string; needs: string }[];
  /** The interview coach on this listing's first question. */
  practice: PracticeDemo;
}

/** Career DNA and the gap simulator, for the sample CV and its two sample jobs. */
export interface CareerDemo {
  years: number;
  roles: number;
  /** How many things a role or project shows; `proven` holds the first few. */
  provenCount: number;
  proven: { label: string; current: boolean; quote: string; where: string }[];
  /** Every job checked, at the score the CV gets today. */
  jobs: { id: string; company: string; title: string; score: number }[];
  /** Closing one gap: what each job that asks for it would score. */
  gaps: { key: string; label: string; kind: GapImpact["kind"]; after: Record<string, number> }[];
  together: { labels: string[]; before: number; after: number } | null;
}

const statusOf = (match: MatchStrength): DemoStatus =>
  match === "strong" ? "strong" : match === "missing" ? "missing" : match === "needs-evidence" ? "listed" : "partial";

/** Cut at a word boundary, so a quote never ends mid-word. */
function trim(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}

export async function landingDemo(): Promise<LandingDemo> {
  const a = await getExampleAnalysis();
  const required = a.skillRows.filter((r) => r.importance === "required");

  /* A rhythm the eye can follow: shown, partly shown, missing, again. Two
     missing rows from different lines of the listing, so the gaps read as
     two different things; the degree is left out, as it is no CV fix. */
  const take = (status: DemoStatus) => required.filter((r) => statusOf(r.match) === status);
  const strong = take("strong").slice(0, 2);
  const partial = [...take("partial").slice(0, 1), ...take("listed").slice(0, 1)];
  const missing = take("missing")
    .filter((r) => !/degree/i.test(r.skill))
    .filter((r, i, all) => all.findIndex((o) => o.requirement.quote === r.requirement.quote) === i)
    .slice(0, 2);
  const order = [strong[0], partial[0], missing[0], strong[1], partial[1], missing[1]].filter(Boolean);

  const rows = order.map((r, i) => ({
    id: `${i}-${r.canonical}`,
    requirement: r.skill.charAt(0).toUpperCase() + r.skill.slice(1),
    status: statusOf(r.match),
    evidence: r.candidateEvidence[0]?.quote ? trim(r.candidateEvidence[0].quote, 84) : null,
  }));

  /* Counted the way the report counts them: required requirements by
     evidence, and nice-to-haves on their own, so the four add up. */
  const totals = {
    requirements: a.skillRows.length,
    strong: required.filter((r) => r.match === "strong").length,
    partial: required.filter((r) => ["partial", "weak", "needs-evidence"].includes(r.match)).length,
    missing: required.filter((r) => r.match === "missing").length,
    nice: a.skillRows.length - required.length,
  };

  const fixes = a.cvSuggestions
    .filter((s) => s.original && s.recommended && s.original !== s.recommended)
    .sort((x, y) => Number(/^Responsible/.test(y.original)) - Number(/^Responsible/.test(x.original)))
    .slice(0, 2)
    .map((s) => ({
      before: s.original,
      after: s.recommended,
      needs: (s as { inputNeeded?: string }).inputNeeded ?? "",
    }));

  return {
    company: a.job.company,
    role: a.job.title,
    score: a.score,
    rows,
    totals,
    fixes,
    practice: practiceFor(a.interview.questions[0]),
  };
}

/**
 * The same person after a second job: what Career DNA shows them, and what the
 * simulator says closing a gap would change. Both are the functions the
 * Career DNA page calls, on the two listings the demo account has checked.
 */
export async function careerDemo(): Promise<CareerDemo> {
  const cv = parseCv(DEMO_CV, "alex-morgan-cv.pdf");
  const analyses = [
    await getExampleAnalysis(),
    await runAnalysis({
      id: DEMO_ANALYSIS_SECONDARY_ID,
      userId: DEMO_USER_ID,
      cv,
      jobText: DEMO_JOB_SECONDARY,
      sourceUrl: null,
      useModel: false,
    }),
  ];
  const dna = careerDnaFrom(cv, analyses);
  const simulation = simulateGaps(cv, analyses, dna.demand);

  /* The three the simulator closes together, then one that is on the CV but
     shown in no role: a different problem with a much cheaper fix. */
  const missing = simulation.gaps.filter((gap) => simulation.together?.labels.includes(gap.label));
  const listed = simulation.gaps.filter((gap) => gap.kind === "listed" && !missing.includes(gap)).slice(0, 1);

  return {
    years: Math.floor(dna.summary.years),
    roles: dna.summary.roles,
    provenCount: dna.proven.length,
    proven: [...dna.proven]
      // Lines with a figure read best at a glance.
      .sort((a, b) => Number(/\d/.test(b.proof[0]?.quote ?? "")) - Number(/\d/.test(a.proof[0]?.quote ?? "")))
      .slice(0, 3)
      .map((capability) => ({
        label: capability.label,
        current: capability.current,
        // In full: the figure is usually at the end of the line.
        quote: trim(capability.proof[0]?.quote ?? "", 180),
        where: capability.proof[0]?.where ?? "",
      })),
    jobs: analyses.map((analysis) => ({
      id: analysis.id,
      company: analysis.job.company,
      title: analysis.job.title,
      score: analysis.score,
    })),
    gaps: [...missing, ...listed].map((gap) => ({
      key: gap.key,
      label: gap.label,
      kind: gap.kind,
      after: Object.fromEntries(gap.jobs.map((job) => [job.analysisId, job.after])),
    })),
    together: simulation.together,
  };
}

/**
 * A sample answer, made only of facts on the sample CV (the read-path
 * latency work at Meridian Payments), run through the simulator's own
 * deterministic rubric (src/lib/interview/evaluate.ts). The scores, the
 * strength, the fix and the follow-up are what the coach gives this answer,
 * the same every time; nothing here is written for the page.
 */
const SAMPLE_ANSWER =
  "At Meridian Payments the payments read path had a p99 latency of 840 milliseconds, and I was responsible for bringing it down. So I restructured the query layer and introduced a read-through cache. As a result p99 went from 840ms to 190ms. Where it stopped: that was the read path, and I have not tuned query performance on the sharded ledger itself.";

function practiceFor(question: Parameters<typeof evaluateAnswer>[0] | undefined): PracticeDemo {
  if (!question) {
    return { question: "", answer: "", overall: 0, scores: [], strength: null, improvement: null, followUp: null };
  }
  const e = evaluateAnswer(question, SAMPLE_ANSWER);
  return {
    question: question.question,
    answer: SAMPLE_ANSWER,
    overall: e.overall,
    scores: (Object.keys(e.scores) as (keyof typeof e.scores)[]).map((key) => ({
      key,
      label: DIMENSION_LABEL[key] ?? key,
      value: e.scores[key],
    })),
    // The rubric's first strength is about the figures the answer gives.
    strength: e.strengths[0] ?? null,
    improvement: e.improvements[0] ?? null,
    followUp: pickFollowUp(question, e),
  };
}
