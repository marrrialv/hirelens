import type { AnalysisResult, Application, CvDocument, SimulationSession } from "@/lib/types";
import { insightsFrom } from "@/lib/cv-library";
import { triage } from "@/lib/analysis/triage";
import { countOf } from "@/lib/utils";
import { employerName } from "@/lib/types";

/**
 * The job-search journey: what you have done, what you have unlocked, and
 * what would be worth doing today.
 *
 * ## The rules this module keeps
 *
 * Every number is something the user did, read from what is stored: the
 * jobs checked, the CV versions saved, the practice sessions, the
 * applications sent. A milestone is reached by doing the thing it names,
 * never by visiting. An idea for today is marked done only when the
 * stored record shows it was done today — never on a click.
 *
 * There are no streaks, no countdowns and nothing that is lost by staying
 * away. Coming back should be worth it because the work is still here and
 * moved forward, not because the product punishes absence.
 */

export interface JourneyInput {
  analyses: AnalysisResult[];
  applications: Application[];
  simulations: SimulationSession[];
  cvDocuments: CvDocument[];
  /** Jobs found by saved searches and not yet looked at. */
  waitingLeads: number;
  now?: Date;
}

export interface JourneyCounts {
  /** Jobs checked against the CV. */
  analysed: number;
  /** CV versions saved with improvements for a job. */
  improved: number;
  /** Practice sessions with at least one answer given. */
  practised: number;
  /** Interview answers given across all practice. */
  answers: number;
  /** Requirements short in an earlier check and fully shown in a later one. */
  gapsClosed: number;
  /** Applications that have left the drafts. */
  sent: number;
}

export interface Milestone {
  key: string;
  title: string;
  /** What reaching it took, in a sentence. */
  description: string;
  achieved: boolean;
  /** When it was reached, if it was. */
  achievedAt: string | null;
  /** Where the user stands toward it. */
  progress: { done: number; of: number };
}

export interface Mission {
  key: string;
  title: string;
  /** Why this, for this person, today. */
  detail: string;
  href: string;
  /** True when the stored record shows it was done today. */
  doneToday: boolean;
}

export interface Journey {
  counts: JourneyCounts;
  milestones: Milestone[];
  /** Up to three ideas for today. Optional by design. */
  missions: Mission[];
  /** An observation across the user's own checks, or null when there are too few. */
  insight: string | null;
}

const SENT_STAGES = new Set(["applied", "assessment", "interview", "final", "offer", "rejected"]);

const byDate = <T>(items: T[], date: (item: T) => string) =>
  [...items].sort((a, b) => date(a).localeCompare(date(b)));

function sameDay(iso: string | null | undefined, now: Date): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  return (
    d.getUTCFullYear() === now.getUTCFullYear() &&
    d.getUTCMonth() === now.getUTCMonth() &&
    d.getUTCDate() === now.getUTCDate()
  );
}

/**
 * Requirements the CV fell short on in one check and fully showed in a later
 * one. The same requirement in two different listings counts: what matters is
 * that the CV now shows something it did not.
 */
function closedGaps(analyses: AnalysisResult[]): { count: number; firstAt: string | null } {
  const shortSince = new Map<string, string>();
  const closed = new Map<string, string>();
  for (const analysis of byDate(analyses, (a) => a.createdAt)) {
    for (const row of analysis.skillRows) {
      if (row.importance !== "required") continue;
      const key = (row.canonical || row.skill).toLowerCase();
      if (row.match === "strong") {
        if (shortSince.has(key) && !closed.has(key)) closed.set(key, analysis.createdAt);
      } else if (!shortSince.has(key)) {
        shortSince.set(key, analysis.createdAt);
      }
    }
  }
  const dates = [...closed.values()].sort();
  return { count: closed.size, firstAt: dates[0] ?? null };
}

function nthDate(dates: string[], n: number): string | null {
  const sorted = [...dates].sort();
  return sorted.length >= n ? sorted[n - 1] : null;
}

export function journeyFor(input: JourneyInput): Journey {
  const now = input.now ?? new Date();
  const analyses = byDate(input.analyses, (a) => a.createdAt);
  const tailored = input.cvDocuments.filter((doc) => doc.kind === "tailored");
  const practised = input.simulations.filter((s) => s.turns.length > 0);
  const answers = practised.reduce((sum, s) => sum + s.turns.length, 0);
  const sent = input.applications.filter((a) => SENT_STAGES.has(a.stage));
  const gaps = closedGaps(analyses);

  const counts: JourneyCounts = {
    analysed: analyses.length,
    improved: tailored.length,
    practised: practised.length,
    answers,
    gapsClosed: gaps.count,
    sent: sent.length,
  };

  const milestone = (
    key: string,
    title: string,
    description: string,
    done: number,
    of: number,
    dates: string[],
  ): Milestone => ({
    key,
    title,
    description,
    achieved: done >= of,
    achievedAt: done >= of ? nthDate(dates, of) : null,
    progress: { done: Math.min(done, of), of },
  });

  const milestones: Milestone[] = [
    milestone(
      "first-check",
      "First job checked",
      "Put your CV against a real listing.",
      counts.analysed,
      1,
      analyses.map((a) => a.createdAt),
    ),
    milestone(
      "first-improvement",
      "First CV improvement",
      "Saved a version of your CV improved for a job.",
      counts.improved,
      1,
      tailored.map((d) => d.createdAt),
    ),
    milestone(
      "evidence-detective",
      "Evidence detective",
      "Checked three different jobs, so patterns can show.",
      counts.analysed,
      3,
      analyses.map((a) => a.createdAt),
    ),
    milestone(
      "gap-closer",
      "Gap closer",
      "Showed a requirement your CV fell short on before.",
      counts.gapsClosed,
      1,
      gaps.firstAt ? [gaps.firstAt] : [],
    ),
    milestone(
      "interview-ready",
      "Interview ready",
      "Answered five practice questions out loud or in writing.",
      counts.answers,
      5,
      practised.flatMap((s) => s.turns.map(() => s.startedAt)),
    ),
    milestone(
      "application-strategist",
      "Application strategist",
      "Sent five applications and kept them on your board.",
      counts.sent,
      5,
      sent.map((a) => a.appliedAt ?? a.updatedAt),
    ),
  ];

  /* ---- Ideas for today: at most three, each tied to this person's data. */
  const missions: Mission[] = [];
  const latest = analyses[analyses.length - 1];

  if (latest) {
    const t = triage(latest);
    const who = employerName(latest.job.company, latest.job.title);
    if (t.rewrites.length) {
      missions.push({
        key: "improve-bullet",
        title: "Improve one CV line",
        detail: `${countOf(t.rewrites.length, "line")} in your check for ${who} can say more. One takes about ${t.rewrites[0].minutes} minutes.`,
        href: `/analysis/${latest.id}#improve`,
        doneToday: tailored.some((d) => sameDay(d.createdAt, now) || sameDay(d.updatedAt, now)),
      });
    }
    if (t.gaps.length) {
      missions.push({
        key: "review-gap",
        title: "Look at one missing requirement",
        detail: `${who[0].toUpperCase()}${who.slice(1)} asks for ${t.gaps[0].title}, and your CV does not show it yet.`,
        href: `/analysis/${latest.id}#requirements`,
        doneToday: false,
      });
    }
  }

  const interviewing = input.applications.find((a) => ["interview", "assessment", "final"].includes(a.stage));
  if (interviewing || practised.length) {
    missions.push({
      key: "practise-question",
      title: "Practise one interview question",
      detail: interviewing
        ? `You are interviewing with ${employerName(interviewing.company, interviewing.role)}. One answer out loud takes a few minutes.`
        : "One answer out loud keeps the practice fresh.",
      href: "/interview",
      doneToday: practised.some((s) => s.turns.length > 0 && sameDay(s.completedAt ?? s.startedAt, now)),
    });
  }

  missions.push({
    key: "analyse-new",
    title: input.waitingLeads ? "Check a job you were sent" : "Check a new job",
    detail: input.waitingLeads
      ? `${countOf(input.waitingLeads, "job")} found for you ${input.waitingLeads === 1 ? "is" : "are"} waiting.`
      : "Every check adds to the patterns below.",
    href: input.waitingLeads ? "/inbox" : "/analyze",
    doneToday: analyses.some((a) => sameDay(a.createdAt, now)),
  });

  /* ---- A personal observation, from the user's own checks. */
  let insight: string | null = null;
  if (analyses.length >= 2) {
    const found = insightsFrom(analyses);
    const strong = found.strengths.filter((s) => s.count >= 2);
    const short = found.improve.filter((s) => s.count >= 2);
    const list = (items: { skill: string }[]) =>
      items.length === 1
        ? items[0].skill
        : `${items
            .slice(0, -1)
            .map((i) => i.skill)
            .join(", ")} and ${items[items.length - 1].skill}`;
    if (strong.length && short.length) {
      insight = `Across your ${analyses.length} checks, your CV keeps proving ${list(strong.slice(0, 2))}, but ${list(short.slice(0, 2))} came up short ${short[0].count === analyses.length ? "every time" : `in ${short[0].count} of them`}.`;
    } else if (short.length) {
      insight = `${list(short.slice(0, 2))} came up short in ${short[0].count} of your ${analyses.length} checks. That is the pattern worth working on first.`;
    } else if (strong.length) {
      insight = `Across your ${analyses.length} checks, your CV keeps proving ${list(strong.slice(0, 2))}. No requirement has come up short more than once.`;
    }
  }

  /*
   * Three at most, the most time-sensitive first: an interview under way,
   * then jobs someone was sent, then the writing work, then a new check.
   */
  const rank: Record<string, number> = {
    "practise-question": interviewing ? 0 : 4,
    "analyse-new": input.waitingLeads ? 1 : 5,
    "improve-bullet": 2,
    "review-gap": 3,
  };
  const chosen = [...missions].sort((a, b) => rank[a.key] - rank[b.key]).slice(0, 3);

  return { counts, milestones, missions: chosen, insight };
}
