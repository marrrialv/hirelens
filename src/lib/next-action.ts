import type {
  AnalysisResult,
  Application,
  SimulationSession,
  Stage,
  User,
} from "@/lib/types";
import { employerName, hasNamedCompany } from "@/lib/types";
import { countOf } from "@/lib/utils";
import { triage } from "@/lib/analysis/triage";
import { buildFindings, summarise } from "@/lib/analysis/findings";
import { PLAN_LIMITS } from "@/lib/pricing";

/*
 * One source for "what can I recover here".
 *
 * The dashboard summed `analysis.improvements[].delta` and the analysis page
 * showed `summarise().recoverable`. On a real walkthrough those produced 3 and
 * 5 for the same application — the findings module builds a remedy for rows the
 * improvements list does not cover — so the dashboard said "nothing meaningful
 * left to recover" directly beneath a header saying one change was worth more
 * than the rest. Both numbers were defensible; having two was not.
 */
function recoverableFor(analysis: AnalysisResult): number {
  /*
   * Falls back rather than throwing.
   *
   * `buildFindings` walks `skillRows`, and this is called on every stored
   * analysis the dashboard loads — including records written by older schema
   * versions. A dashboard that throws because one saved analysis predates a
   * field is a worse outcome than a slightly less precise number on that one
   * row, so the improvements sum stands in where the richer view cannot build.
   */
  try {
    return summarise(analysis, buildFindings(analysis)).recoverable;
  } catch {
    return (analysis.improvements ?? []).reduce(
      (total, improvement) => total + improvement.delta,
      0,
    );
  }
}

/** The best-value rewrite, or null — with the same old-schema guard as above. */
function firstRewrite(analysis: AnalysisResult): { title: string; points: number; minutes: number } | null {
  try {
    const top = triage(analysis).rewrites[0];
    return top ? { title: top.title, points: top.points, minutes: top.minutes ?? 15 } : null;
  } catch {
    const top = (analysis.improvements ?? [])[0];
    return top ? { title: top.title, points: top.delta, minutes: top.effortMinutes ?? 15 } : null;
  }
}

/**
 * The one thing to do next.
 *
 * ## Why this is a module and not a prop
 *
 * Every screen in the product ended with a row of buttons, and each row had
 * been chosen locally: the analysis page offered "Improve my CV" and "Prepare
 * for interview" side by side, in the same size, forever — the same pair
 * whether the candidate had ten recoverable points or none, whether they had
 * already rewritten their CV, whether they had an interview next week. Two
 * equally-weighted buttons is a question, and a product that has just spent a
 * page telling someone exactly what is wrong should not then ask them what they
 * would like to do about it.
 *
 * So the recommendation is computed from the same state the page is already
 * showing, in one place, and every surface renders the result the same way:
 * one primary, at most two quiet alternatives.
 *
 * ## The rule the labels follow
 *
 * A recommendation names its object. "Fix your highest-impact gap" is a
 * category; "Add PostgreSQL to your Northwind role — 8 points, 15 minutes" is
 * an instruction, and only the second one can be acted on without first
 * deciding what it means. Where the state does not support a specific label,
 * the generic one is used and `because` says why — never the reverse.
 */

export interface NextAction {
  /** The single recommended action. Names its object wherever state allows. */
  label: string;
  href: string;
  /**
   * One line on why this and not something else.
   *
   * Present on every action, because a recommendation a user cannot
   * interrogate is indistinguishable from a button that was always there.
   */
  because: string;
  /** Never more than two. A third option is a menu, and a menu is not advice. */
  alternatives: { label: string; href: string }[];
  /**
   * Where the action takes a score, when it is about one: the match now,
   * and the ceiling the modelled fixes reach (score + recoverable, capped
   * at 100 — the same ceiling the analysis page shows).
   */
  lift?: { from: number; to: number };
}

/** Minutes, rounded to something a person would say out loud. */
function saidAloud(minutes: number): string {
  if (minutes <= 1) return "a minute";
  if (minutes < 45) return `${Math.round(minutes / 5) * 5} minutes`;
  if (minutes < 90) return "about an hour";
  return `${Math.round(minutes / 60)} hours`;
}

/* ====================================================== The dashboard --- */

/**
 * The whole-account recommendation.
 *
 * Ordered by what blocks what: without a CV nothing works, without an analysis
 * there is nothing to act on, and only then does the question become which of
 * your existing applications deserves the next hour.
 */
export function dashboardAction(
  user: Pick<User, "cv" | "plan">,
  analyses: AnalysisResult[],
  applications: Application[],
): NextAction {
  // "Pro" here means "can open the rewrite": the one door this recommends.
  const isPro = PLAN_LIMITS[user.plan].cvRewrite;
  if (!user.cv) {
    return {
      label: "Add your CV",
      href: "/profile",
      because: "Nothing here can run without it — every score is your CV against a listing.",
      alternatives: [],
    };
  }

  if (!analyses.length) {
    return {
      label: "Analyse your first job",
      href: "/analyze",
      because: "Your CV is in. One listing turns it into a score you can act on.",
      alternatives: [],
    };
  }

  /*
   * Among applications still in play, the one with the most recoverable points
   * is where an hour buys the most. "Most recoverable", not "lowest score": a
   * 40 with nothing recoverable is a role you are not qualified for, and
   * sending someone to spend an evening on it would be the wrong advice
   * delivered confidently.
   */
  const live = applications.filter(
    (application) => !["rejected", "offer"].includes(application.stage),
  );

  const candidates = live
    .map((application) => ({
      application,
      analysis: analyses.find((entry) => entry.id === application.analysisId),
    }))
    .filter(
      (entry): entry is { application: Application; analysis: AnalysisResult } =>
        Boolean(entry.analysis),
    )
    .map((entry) => ({
      ...entry,
      recoverable: recoverableFor(entry.analysis),
    }))
    .sort((a, b) => b.recoverable - a.recoverable);

  const best = candidates[0];

  if (best && best.recoverable >= 4) {
    /*
     * The CV rewrite page is Pro-gated, so a free account sent there meets a
     * wall where it was promised points. The finding itself is on the analysis
     * page and open to everyone, so that is where a free reader is pointed —
     * same recommendation, a door that opens.
     */
    return {
      label: isPro
        ? `Improve your ${employerName(best.analysis.job.company, best.analysis.job.title)} application`
        : `See what is costing your ${employerName(best.analysis.job.company, best.analysis.job.title)} application`,
      href: isPro
        ? `/analysis/${best.analysis.id}/cv`
        : `/analysis/${best.analysis.id}`,
      because: (() => {
        const first = firstRewrite(best.analysis);
        const where = hasNamedCompany(best.analysis.job.company) ? `${best.analysis.job.title} at ${best.analysis.job.company}` : `the ${best.analysis.job.title} listing`;
        return first
          ? `You can win back ${countOf(best.recoverable, "point")} on ${where}. Start with “${first.title.replace(/[.:]+$/, "")}” — about ${first.minutes} minutes for +${first.points.toFixed(1)} points.`
          : `${countOf(best.recoverable, "point")} are yours to win back on ${where} — more than on anything else you are tracking.`;
      })(),
      alternatives: [
        { label: "Analyse another job", href: "/analyze" },
        { label: "See everything you are tracking", href: "/applications" },
      ],
      lift: {
        from: best.analysis.score,
        to: Math.min(100, best.analysis.score + best.recoverable),
      },
    };
  }

  const interviewing = live.find((application) =>
    ["interview", "assessment", "final"].includes(application.stage),
  );
  if (interviewing) {
    /*
     * The sentence names what is ready and how long it takes, not the stage
     * — "it is at interview stage" told the reader something they knew.
     */
    const analysis = analyses.find((entry) => entry.id === interviewing.analysisId);
    const questions = analysis?.interview.questions.length ?? 0;
    const stage = interviewing.stage === "final" ? "final round" : interviewing.stage === "assessment" ? "assessment" : "interview";
    return {
      label: `Practise for ${employerName(interviewing.company, interviewing.role)}`,
      href: interviewing.analysisId ? `/analysis/${interviewing.analysisId}/interview` : "/interview",
      because: questions
        ? `Your ${employerName(interviewing.company, interviewing.role)} ${stage} is the closest you are to an offer. ${questions} likely questions are ready. Practising the top three takes about fifteen minutes.`
        : `Your ${employerName(interviewing.company, interviewing.role)} ${stage} is the closest you are to an offer. Read the questions this job is likely to ask before the day.`,
      alternatives: [{ label: "Analyse another job", href: "/analyze" }],
    };
  }

  return {
    label: "Analyse another job",
    href: "/analyze",
    because: candidates.length
      ? `Every one of your ${live.length} live ${live.length === 1 ? "application is" : "applications are"} written as well as they can be. The next hour is worth more on a new listing than on another edit.`
      : "You have no live applications. A new listing is the only thing that moves this forward.",
    alternatives: [{ label: "Review what you are tracking", href: "/applications" }],
  };
}

/* ======================================================== An analysis --- */

/**
 * After reading the result.
 *
 * Names the specific change and what it is worth, because "Improve my CV" is a
 * destination and "Add Kubernetes to your Northwind role — 8 points, 15
 * minutes" is an instruction.
 */
export function analysisAction(
  analysis: AnalysisResult,
  isPro = true,
): NextAction {
  const top = firstRewrite(analysis);
  const recoverable = recoverableFor(analysis);

  /*
   * A recommendation must not lead to a wall.
   *
   * Walked through as a new free account: the primary action on the result page
   * read "Fix your highest-impact gap", and the page it opened said "CV
   * optimisation is a Pro feature". The product had just named the change, its
   * value and its cost in minutes — and then charged for the door.
   *
   * The gate itself is fine; leading with it is not. A free reader already has
   * the fix in prose on the analysis page, and the interview questions are
   * genuinely open to them, so that is what the recommendation points at. The
   * rewrite stays available as a plainly-labelled alternative rather than as
   * the main road.
   */
  if (!isPro) {
    return {
      label: "Prepare for the interview",
      href: `/analysis/${analysis.id}/interview`,
      because: top
        ? `The change worth most here — “${top.title.replace(/[.:]+$/, "")}” — is written out in full further down this page. The interview questions are the other half, and they are ready now.`
        : "The interview questions for this job are ready, taken from what it asks for.",
      alternatives: [
        { label: "Line-by-line CV rewrites (Pro)", href: `/analysis/${analysis.id}/cv` },
        { label: "What we know about them", href: `/analysis/${analysis.id}/company` },
      ],
    };
  }

  if (top && top.points > 0) {
    return {
      label: "Make the change worth the most",
      href: `/analysis/${analysis.id}/cv`,
      because: `“${top.title.replace(/[.:]+$/, "")}” is worth ${countOf(Math.round(top.points), "point")} for about ${saidAloud(top.minutes)} of work. Nothing else on this application pays back faster.`,
      alternatives: [
        { label: "Prepare for the interview", href: `/analysis/${analysis.id}/interview` },
        { label: "What we know about them", href: `/analysis/${analysis.id}/company` },
      ],
    };
  }

  /*
   * No recoverable points is a real answer, not a fallback. It means the CV
   * already says everything true of them that this listing asks for, and the
   * remaining work is the conversation — so the recommendation changes rather
   * than sending them to a rewrite page that has nothing to offer.
   */
  return {
    label: "Prepare for the interview",
    href: `/analysis/${analysis.id}/interview`,
    because:
      recoverable > 0
        ? "What is left on the CV is worth less than an hour of interview practice."
        : "Nothing here is recoverable by rewriting — your CV already evidences what it can. The rest is the conversation.",
    alternatives: [
      { label: "What we know about them", href: `/analysis/${analysis.id}/company` },
      { label: "Analyse another job", href: "/analyze" },
    ],
  };
}

/* ============================================= After the CV rewrite --- */

/**
 * After acting on the CV suggestions.
 *
 * The recommendation is to re-run, and the reason is the honest one: the score
 * on screen was computed from the CV as it was, so until the analysis runs
 * again the improvement is invisible to the product.
 */
export function cvAction(analysis: AnalysisResult): NextAction {
  return {
    label: "Run the analysis again",
    href: "/analyze",
    because: `Your score of ${analysis.score} was measured against the CV as it was. Re-run it with the updated version and the gaps you closed will show.`,
    alternatives: [
      { label: "Prepare for the interview", href: `/analysis/${analysis.id}/interview` },
      { label: "Back to the result", href: `/analysis/${analysis.id}` },
    ],
  };
}

/* ================================================ Before the interview --- */

export function interviewPrepAction(
  analysis: AnalysisResult,
  isPro: boolean,
): NextAction {
  const count = analysis.interview.questions.length;

  if (!isPro) {
    return {
      label: "See how the simulator works",
      href: "/pricing",
      because: `${countOf(count, "question")} are ready for this role. Running them with scored feedback is a Pro feature.`,
      alternatives: [{ label: "Back to the result", href: `/analysis/${analysis.id}` }],
    };
  }

  return {
    label: "Start a mock interview",
    href: `/interview/${analysis.id}`,
    because: `${countOf(count, "question")} taken from this job and your CV. We score each answer as you give it. About fifteen minutes.`,
    alternatives: [
      { label: "Read the questions first", href: `/analysis/${analysis.id}/interview#questions` },
      { label: "What we know about them", href: `/analysis/${analysis.id}/company` },
    ],
  };
}

/* ================================================= After the interview --- */

/**
 * After a session.
 *
 * Names the weakest answer, because "practise more" is not an instruction and
 * the session already knows which question went worst.
 */
export function interviewDoneAction(
  session: SimulationSession,
  weakest: { question: string; score: number } | null,
): NextAction {
  if (weakest) {
    return {
      label: "Practise your weakest answer",
      href: `/interview/${session.analysisId}`,
      because: `“${weakest.question.slice(0, 90)}${weakest.question.length > 90 ? "…" : ""}” scored ${weakest.score}. Redoing one answer moves more than running the whole set again.`,
      alternatives: [
        { label: "Improve the CV instead", href: `/analysis/${session.analysisId}/cv` },
        { label: "Back to the result", href: `/analysis/${session.analysisId}` },
      ],
    };
  }

  return {
    label: "Run the set again",
    href: `/interview/${session.analysisId}`,
    because: "Nothing scored badly enough to single out. A second pass under time pressure is the next useful thing.",
    alternatives: [
      { label: "Back to the result", href: `/analysis/${session.analysisId}` },
    ],
  };
}

/* ================================================== A tracked application --- */

/**
 * What a tracked application needs, by where it has got to.
 *
 * Each stage has one obvious next move and it is rarely "update the stage" —
 * that is bookkeeping, and bookkeeping is what the rest of the page is for.
 */
export function applicationAction(
  application: Application,
  analysis: AnalysisResult | null,
): NextAction {
  const base = analysis ? `/analysis/${analysis.id}` : "/analyze";

  const byStage: Partial<Record<Stage, NextAction>> = {
    saved: {
      label: "Close the gaps before you send it",
      href: `${base}/cv`,
      because: application.nextAction
        ? `${application.nextAction} — worth doing while this is still unsent.`
        : "This is still unsent, which is the only point at which the CV is free to change.",
      alternatives: [{ label: "Prepare for the interview", href: `${base}/interview` }],
    },
    preparing: {
      label: "Close the gaps before you send it",
      href: `${base}/cv`,
      because: application.nextAction ?? "Still unsent — the CV is free to change until it goes.",
      alternatives: [{ label: "Prepare for the interview", href: `${base}/interview` }],
    },
    applied: {
      label: "Prepare for the interview",
      href: `${base}/interview`,
      because: "It is out of your hands now. The only remaining variable is how you answer.",
      alternatives: [{ label: "Analyse another job", href: "/analyze" }],
    },
    assessment: {
      label: "Run a mock interview",
      href: analysis ? `/interview/${analysis.id}` : "/interview",
      because: "You are past the screen. Practice under time pressure is what separates the next two stages.",
      alternatives: [{ label: "What we know about them", href: `${base}/company` }],
    },
    interview: {
      label: "Run a mock interview",
      href: analysis ? `/interview/${analysis.id}` : "/interview",
      because: "This is the stage the simulator was built for. Fifteen minutes now is worth more than an hour of reading.",
      alternatives: [{ label: "What we know about them", href: `${base}/company` }],
    },
    final: {
      label: "Prepare your questions for them",
      href: `${base}/company`,
      because: "At final stage the questions you ask carry as much weight as the ones you answer.",
      alternatives: [
        { label: "Run one more mock", href: analysis ? `/interview/${analysis.id}` : "/interview" },
      ],
    },
    offer: {
      label: "Analyse another job",
      href: "/analyze",
      because: "Nothing to improve here. A second offer is the strongest position you can negotiate from.",
      alternatives: [{ label: "See everything you are tracking", href: "/applications" }],
    },
    rejected: {
      label: "Apply what you learned",
      href: "/analyze",
      because:
        analysis && analysis.improvements.length
          ? `The gaps this one exposed — starting with ${analysis.improvements[0].title.toLowerCase()} — will come up again.`
          : "The next listing is the only thing this changes.",
      alternatives: [{ label: "See everything you are tracking", href: "/applications" }],
    },
  };

  return (
    byStage[application.stage] ?? {
      label: "Back to the result",
      href: base,
      because: "Everything about this application starts from its analysis.",
      alternatives: [],
    }
  );
}
