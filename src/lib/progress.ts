import type { AnalysisResult, Application, Stage } from "@/lib/types";
import { countOf } from "@/lib/utils";

/**
 * Progress, and what needs attention — the two things a dashboard is for.
 *
 * ## What this replaces
 *
 * Four figures in a band: Applications, Interviews, Offers, Avg. strength.
 * They are the default shape every SaaS dashboard arrives in, and none of them
 * changes what a person does next. "Interviews 1" is a fact about the past;
 * "Offers 0" is a fact about the past that also happens to be discouraging; an
 * average score across a backend role, a nursing post and a marketing job is
 * an average of things that were never the same quantity.
 *
 * The questions a job seeker actually opens this page holding are *where am I*,
 * *what have I improved*, and *what needs me today*. All three are answerable
 * from data the product already stores — and answerable with specifics, which
 * is the difference between a dashboard and a scoreboard.
 *
 * ## The honesty rule
 *
 * Improvement is only claimed where it can be shown: a re-analysis of the same
 * role that scored higher, a gap that was evidenced the second time. A rising
 * average across *different* listings is not improvement — it may only mean the
 * recent ones were easier — and this module says so rather than taking credit.
 */

export interface ImprovementSignal {
  /** What got better, in the user's own history. */
  headline: string;
  /** The arithmetic behind it. */
  detail: string;
  /** Where to see it. */
  href: string | null;
  /**
   * The two scores, when this signal is a re-analysis of the same listing.
   *
   * The headline already contains both numbers in prose, and prose is what the
   * screen reader and the no-JavaScript render should get. This exists so the
   * *visual* rendering can do the one thing a sentence cannot: show the number
   * travelling from the first to the second.
   *
   * It is the only moment in the product where the user changed something and
   * the product can prove it — worth more than a line of text reporting it
   * happened. Absent on signals that are not a score comparison, so the UI
   * falls back to the sentence rather than inventing a movement.
   */
  rise?: { from: number; to: number };
  /**
   * The headline with the two figures taken out — "Your Stripe application".
   *
   * Needed because a UI that draws `rise` visually must not also print a
   * sentence containing the same two numerals underneath it. The full
   * `headline` stays as the accessible and pre-hydration text; this is what is
   * shown beside the figures once they are being drawn.
   */
  subject?: string;
}

export interface AttentionRow {
  applicationId: string;
  analysisId: string | null;
  company: string;
  role: string;
  stage: Stage;
  /** Why this one is on the list, stated in points or in stage. */
  reason: string;
  /** What to do about it. */
  action: { label: string; href: string };
  /** Sort key. Higher is more urgent. */
  urgency: number;
}

const LIVE_STAGES: Stage[] = [
  "saved",
  "preparing",
  "applied",
  "assessment",
  "interview",
  "final",
];

/* ==================================================== What has improved --- */

/**
 * Improvement, only where the same thing was measured twice.
 *
 * A re-analysis of the same company and role is the one clean comparison this
 * product can make: same listing, same rubric, a CV that changed in between.
 * Everything else is a comparison between different questions.
 */
export function improvementSignals(
  analyses: AnalysisResult[],
): ImprovementSignal[] {
  const signals: ImprovementSignal[] = [];

  /* Group re-runs of the same role at the same employer, oldest first. */
  const byRole = new Map<string, AnalysisResult[]>();
  for (const analysis of analyses) {
    const key = `${analysis.job.company.toLowerCase()}::${analysis.job.title.toLowerCase()}`;
    byRole.set(key, [...(byRole.get(key) ?? []), analysis]);
  }

  let bestRise: { first: AnalysisResult; last: AnalysisResult; delta: number } | null =
    null;

  for (const group of byRole.values()) {
    if (group.length < 2) continue;
    const ordered = [...group].sort(
      (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );
    const first = ordered[0];
    const last = ordered[ordered.length - 1];
    const delta = last.score - first.score;
    if (delta > 0 && (!bestRise || delta > bestRise.delta)) {
      bestRise = { first, last, delta };
    }
  }

  if (bestRise) {
    signals.push({
      headline: `Your ${bestRise.last.job.company} application went from ${bestRise.first.score} to ${bestRise.last.score}`,
      detail: `The same job, checked again after you changed your CV. That is ${countOf(bestRise.delta, "point")} you really won back — not a different job giving a different score.`,
      href: `/analysis/${bestRise.last.id}`,
      rise: { from: bestRise.first.score, to: bestRise.last.score },
      subject: `Your ${bestRise.last.job.company} application`,
    });

    /*
     * Which requirements flipped. This is the specific claim — "you closed
     * PostgreSQL and Kafka" — and it is checkable by opening either analysis.
     */
    const before = new Set(
      bestRise.first.skillRows
        .filter((row) => row.match === "missing" && row.importance === "required")
        .map((row) => row.canonical),
    );
    const closed = bestRise.last.skillRows
      .filter((row) => row.match !== "missing" && before.has(row.canonical))
      .map((row) => row.skill);

    if (closed.length) {
      signals.push({
        headline: `You closed ${countOf(closed.length, "requirement")}`,
        detail: `${closed.slice(0, 4).join(", ")} — evidenced in the rewrite where the first version had nothing.`,
        href: `/analysis/${bestRise.last.id}/cv`,
      });
    }
  }

  return signals;
}

/**
 * The trend, described honestly.
 *
 * Returns null rather than a reassuring sentence when the history cannot
 * support one. A rising average across different listings is explicitly *not*
 * called improvement — the caption says what it is instead.
 */
export function trendStatement(
  scores: number[],
): { text: string; delta: number } | null {
  if (scores.length < 3) return null;

  const half = Math.floor(scores.length / 2);
  const early = scores.slice(0, half);
  const late = scores.slice(-half);
  const mean = (values: number[]) =>
    Math.round(values.reduce((total, value) => total + value, 0) / values.length);

  const delta = mean(late) - mean(early);

  if (Math.abs(delta) < 4) {
    return {
      delta,
      text: `Your scores have held steady around ${mean(late)} across ${countOf(scores.length, "scored application")}. Different listings ask for different things, so a flat line here mostly means you are applying to a consistent standard of role.`,
    };
  }

  return {
    delta,
    /*
     * Deliberately not "you are improving". These are different listings, and
     * the average could have risen because the recent ones asked for less.
     * The reader is told what moved and what would settle the question.
     */
    text:
      delta > 0
        ? `Your last ${half} applications scored ${mean(late)} on average. Your first ${half} scored ${mean(early)}. But these are different jobs, so it does not prove your CV got better. To prove that, check an old job again.`
        : `Your last ${half} applications averaged ${mean(late)}, down from ${mean(early)}. Usually this means you have started aiming at harder roles rather than that anything got worse.`,
  };
}

/* ================================================== What needs attention --- */

/**
 * The applications that need something, ranked, with the reason.
 *
 * The dashboard used to surface exactly one — the weakest live application —
 * and a list of six more in creation order. One is too few to plan a day
 * around and six unranked is a list, not a recommendation. This ranks by what
 * is actually at stake and stops at three, because a fourth thing to do today
 * is a fifth thing that will not get done.
 */
export function attentionRows(
  applications: Application[],
  analyses: AnalysisResult[],
): AttentionRow[] {
  const rows: AttentionRow[] = [];

  for (const application of applications) {
    if (!LIVE_STAGES.includes(application.stage)) continue;

    const analysis = application.analysisId
      ? analyses.find((entry) => entry.id === application.analysisId)
      : undefined;

    /*
     * An interview stage with no practice behind it is the most urgent thing
     * on any dashboard: it is time-boxed by someone else's calendar, and it is
     * the only stage where preparation cannot be done later.
     */
    if (["interview", "assessment", "final"].includes(application.stage)) {
      rows.push({
        applicationId: application.id,
        analysisId: application.analysisId ?? null,
        company: application.company,
        role: application.role,
        stage: application.stage,
        reason: `You are at the ${application.stage} stage. This is the only one here where someone else is waiting on you.`,
        action: analysis
          ? { label: "Run a mock interview", href: `/interview/${analysis.id}` }
          : { label: "Open the application", href: `/applications/${application.id}` },
        urgency: 100,
      });
      continue;
    }

    if (!analysis) continue;

    const recoverable = analysis.improvements.reduce(
      (total, improvement) => total + improvement.delta,
      0,
    );

    /*
     * Unsent, with points on the table. The CV is only free to change before
     * it is sent, so this is genuinely time-sensitive in a way a sent
     * application is not.
     */
    if (["saved", "preparing"].includes(application.stage) && recoverable >= 4) {
      const top = analysis.improvements[0];
      rows.push({
        applicationId: application.id,
        analysisId: analysis.id,
        company: application.company,
        role: application.role,
        stage: application.stage,
        reason: top
          ? // Only the first character, or "Add Kubernetes" becomes
            // "add kubernetes" — the same acronym-flattening bug the analysis
            // engine's `lowerFirst` exists to avoid.
            `You can still win back ${countOf(recoverable, "point")} here, and you have not sent it yet. Start with “${top.title.replace(/[.:]+$/, "")}”.`
          : `You can still win back ${countOf(recoverable, "point")} here, and you have not sent it yet.`,
        action: { label: "Close the gaps", href: `/analysis/${analysis.id}/cv` },
        urgency: 50 + Math.min(recoverable, 40),
      });
    }
  }

  return rows.sort((a, b) => b.urgency - a.urgency).slice(0, 3);
}

/* ================================================================ Where --- */

/**
 * Where the search stands, in one sentence, with the numbers that carry it.
 *
 * Replaces the four-figure band. The counts are still here — they are real —
 * but they arrive inside a sentence that says what they mean together, rather
 * than as four large numerals inviting the reader to work that out.
 */
export function whereYouAre(
  applications: Application[],
  analyses: AnalysisResult[],
): string {
  if (!applications.length) {
    return analyses.length
      ? "You have analysed a listing but are not tracking any applications yet."
      : "Nothing tracked yet. One listing is enough to start.";
  }

  const live = applications.filter((a) => LIVE_STAGES.includes(a.stage));
  const talking = applications.filter((a) =>
    ["interview", "assessment", "final"].includes(a.stage),
  );
  const unsent = live.filter((a) => ["saved", "preparing"].includes(a.stage));
  const closed = applications.filter((a) => a.stage === "rejected");
  const offers = applications.filter((a) => a.stage === "offer");

  const parts: string[] = [];
  parts.push(
    `${countOf(live.length, "live application")} out of ${applications.length}`,
  );
  if (talking.length) parts.push(`${talking.length} at interview or later`);
  // Not `countOf` — it inflects the noun, and "14 still unsents" is what you
  // get when a pluraliser is handed an adjective phrase.
  if (unsent.length) parts.push(`${unsent.length} still unsent`);
  if (offers.length) parts.push(`${countOf(offers.length, "offer")}`);
  if (closed.length && !talking.length && !offers.length) {
    parts.push(`${closed.length} closed`);
  }

  return `${parts.join(", ")}.`;
}
