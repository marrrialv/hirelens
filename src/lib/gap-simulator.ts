import type { AnalysisResult, JobRequirement, ParsedCv } from "@/lib/types";
import { scoreApplication, type MatchResult } from "@/lib/scoring/engine";
import { demandKey, type DemandRow } from "@/lib/career-dna";

/**
 * The career gap simulator: what closing a gap would change, worked out.
 *
 * For each gap that recurs across the jobs someone has checked, every one of
 * those jobs is re-scored by the real engine with that requirement taken as
 * shown in a role (`scoreApplication`'s `assume`). The figures are the
 * engine's own — not an estimate of what a gap is "worth" — so they move the
 * way an X-Ray would move: through the skills score and through how much of
 * the person's experience counts as relevant.
 *
 * Both sides are scored against the CV as it is now. A job checked against an
 * older CV would otherwise compare today's simulation with last month's
 * baseline and credit the gap with a change the CV made.
 *
 * It simulates; it never writes. Nothing here touches a CV or an analysis.
 *
 * Cost: one baseline per job, then one re-score per job that asks for each
 * gap, with every unchanged requirement's classification reused from the
 * baseline — so a re-score costs the one row that changed plus the cheap
 * dimensions, not a fresh X-Ray.
 */

export interface JobImpact {
  analysisId: string;
  company: string;
  title: string;
  before: number;
  after: number;
}

export interface GapImpact {
  key: string;
  label: string;
  /** Not on the CV at all, or named on it but shown in no role. */
  kind: "missing" | "listed";
  /** Jobs among those simulated that ask for it. */
  jobs: JobImpact[];
  /** Mean change across those jobs, to one decimal. */
  averageGain: number;
}

export interface Simulation {
  /** Jobs re-scored: the most recent, capped. */
  simulated: number;
  gaps: GapImpact[];
  /**
   * The top gaps closed at once, when there is more than one: mean coverage
   * across every simulated job, in whole points like every other score.
   */
  together: { labels: string[]; before: number; after: number } | null;
}

/** Re-scoring is cheap but not free; recent jobs are the ones that matter. */
const MAX_JOBS = 12;
const MAX_GAPS = 6;

const round1 = (value: number) => Math.round(value * 10) / 10;
const mean = (values: number[]) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0);

export function simulateGaps(cv: ParsedCv, analyses: AnalysisResult[], demand: { gaps: DemandRow[]; quickFixes: DemandRow[] }): Simulation {
  const recent = [...analyses].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, MAX_JOBS);
  if (!recent.length) return { simulated: 0, gaps: [], together: null };

  /* Today's CV against each job, once; its classifications are reused below. */
  const classified = new Map<JobRequirement, MatchResult>();
  const baseline = new Map(recent.map((analysis) => [analysis.id, scoreApplication(analysis.job, cv, { classified }).score]));
  const rescore = (analysis: AnalysisResult, assume: (requirement: JobRequirement) => boolean) =>
    scoreApplication(analysis.job, cv, { assume, classified }).score;

  const candidates: { row: DemandRow; kind: GapImpact["kind"] }[] = [
    ...demand.gaps.map((row) => ({ row, kind: "missing" as const })),
    ...demand.quickFixes.map((row) => ({ row, kind: "listed" as const })),
  ];

  const gaps: GapImpact[] = [];
  for (const { row, kind } of candidates) {
    const asking = recent.filter((analysis) =>
      analysis.job.requirements.some((requirement) => demandKey(requirement.label, requirement.canonical) === row.key),
    );
    if (!asking.length) continue;
    const jobs = asking.map((analysis) => ({
      analysisId: analysis.id,
      company: analysis.job.company,
      title: analysis.job.title,
      before: baseline.get(analysis.id) ?? analysis.score,
      after: rescore(analysis, (requirement) => demandKey(requirement.label, requirement.canonical) === row.key),
    }));
    const averageGain = round1(mean(jobs.map((job) => job.after - job.before)));
    // A gap whose closing would change nothing is not worth a person's time.
    if (averageGain <= 0) continue;
    gaps.push({ key: row.key, label: row.label, kind, jobs: jobs.sort((a, b) => b.after - b.before - (a.after - a.before)), averageGain });
  }

  gaps.sort((a, b) => b.averageGain * b.jobs.length - a.averageGain * a.jobs.length);
  const top = gaps.slice(0, MAX_GAPS);

  /* All of the top three at once, across every job re-scored. */
  const closing = top.slice(0, 3);
  let together: Simulation["together"] = null;
  if (closing.length > 1) {
    const keys = new Set(closing.map((gap) => gap.key));
    const after = recent.map((analysis) =>
      rescore(analysis, (requirement) => keys.has(demandKey(requirement.label, requirement.canonical))),
    );
    together = {
      labels: closing.map((gap) => gap.label),
      before: Math.round(mean(recent.map((analysis) => baseline.get(analysis.id) ?? analysis.score))),
      after: Math.round(mean(after)),
    };
  }

  return { simulated: recent.length, gaps: top, together };
}
