import type {
  PracticeDrill,
  SimulationSession,
  SimulationTurn,
} from "@/lib/types";

/**
 * What the session added up to.
 *
 * The simulator used to end on "You've worked through all 8 questions" and a
 * link back to prep. Every turn had been graded in detail and then thrown away
 * — nothing looked across them, so the one thing a candidate most needs after
 * practice ("what do I actually work on?") was the one thing the product never
 * said.
 *
 * Everything here is aggregated from turns that already happened. There is no
 * new judgement, no model call, and nothing that could be true of a different
 * candidate: the weakest dimension is the arithmetic mean of scores they were
 * shown one at a time, and the drills are the ones their own answers produced.
 */

export interface SessionDebrief {
  answered: number;
  totalQuestions: number;
  /** Mean overall across first attempts only. */
  average: number;
  /** Best and worst question, by score, quoted. */
  best: { question: string; score: number } | null;
  weakest: { question: string; score: number } | null;
  /** Mean per dimension, worst first. */
  dimensions: { key: string; label: string; score: number }[];
  /** The pattern across answers, stated once. */
  verdict: string;
  /** Deduplicated drills from the weakest answers, hardest gap first. */
  plan: PracticeDrill[];
  /** True when they retried something and it improved. */
  improvement: { question: string; from: number; to: number } | null;
}

export const DIMENSION_LABEL: Record<string, string> = {
  relevance: "Answering what was asked",
  technicalDepth: "Depth of reasoning",
  specificity: "Specificity",
  structure: "Structure",
  impact: "Impact",
  communication: "Delivery",
};

/** One turn per question — the first attempt, which is the honest baseline. */
function firstAttempts(turns: SimulationTurn[]): SimulationTurn[] {
  const seen = new Map<string, SimulationTurn>();
  for (const turn of turns) {
    if (turn.isFollowUp) continue;
    if (!seen.has(turn.questionId)) seen.set(turn.questionId, turn);
  }
  return [...seen.values()];
}

function mean(values: number[]): number {
  if (!values.length) return 0;
  return Math.round(values.reduce((total, value) => total + value, 0) / values.length);
}

export function buildDebrief(session: SimulationSession): SessionDebrief | null {
  const attempts = firstAttempts(session.turns).filter(
    (turn) => turn.evaluation.overall > 0,
  );
  if (!attempts.length) return null;

  const average = mean(attempts.map((turn) => turn.evaluation.overall));

  const sorted = [...attempts].sort(
    (a, b) => a.evaluation.overall - b.evaluation.overall,
  );
  const worst = sorted[0];
  const top = sorted[sorted.length - 1];

  /* Dimension means, including relevance where the turn recorded one. */
  const keys = ["relevance", "technicalDepth", "specificity", "structure", "impact", "communication"];
  const dimensions = keys
    .map((key) => {
      const values = attempts
        .map((turn) =>
          key === "relevance"
            ? turn.evaluation.relevance
            : (turn.evaluation.scores as Record<string, number>)[key],
        )
        .filter((value): value is number => typeof value === "number");
      return { key, label: DIMENSION_LABEL[key] ?? key, score: mean(values), counted: values.length };
    })
    .filter((entry) => entry.counted > 0)
    .map(({ key, label, score }) => ({ key, label, score }))
    .sort((a, b) => a.score - b.score);

  /*
   * The plan is their drills, not a generic curriculum.
   *
   * Collected from the weakest answers first and deduplicated by title, so a
   * candidate who was vague three times gets that drill once rather than three
   * near-identical cards.
   */
  const plan: PracticeDrill[] = [];
  const titles = new Set<string>();
  for (const turn of sorted) {
    for (const drill of turn.evaluation.drills ?? []) {
      if (titles.has(drill.title)) continue;
      titles.add(drill.title);
      plan.push(drill);
      if (plan.length >= 4) break;
    }
    if (plan.length >= 4) break;
  }

  /*
   * Did retrying actually help? Only reported when it did, and with the two
   * numbers, because "keep practising" is worth nothing next to "you went from
   * 41 to 68 on the one you redid".
   */
  let improvement: SessionDebrief["improvement"] = null;
  const byQuestion = new Map<string, SimulationTurn[]>();
  for (const turn of session.turns) {
    if (turn.isFollowUp) continue;
    byQuestion.set(turn.questionId, [...(byQuestion.get(turn.questionId) ?? []), turn]);
  }
  for (const [, turns] of byQuestion) {
    if (turns.length < 2) continue;
    const from = turns[0].evaluation.overall;
    const to = turns[turns.length - 1].evaluation.overall;
    if (to - from > (improvement ? improvement.to - improvement.from : 4)) {
      improvement = { question: turns[0].question, from, to };
    }
  }

  const weakestDimension = dimensions[0];
  const spread = top.evaluation.overall - worst.evaluation.overall;

  /*
   * One sentence naming the pattern, chosen by what the numbers show rather
   * than by the average alone. A candidate scoring 60 everywhere and one
   * scoring 85 and 35 have the same mean and completely different problems.
   */
  const verdict =
    attempts.length < 2
      ? `One answer scored ${average}. ${weakestDimension ? `${weakestDimension.label.toLowerCase()} was its weakest dimension at ${weakestDimension.score}.` : ""}`.trim()
      : spread >= 30
        ? `Your answers ranged from ${worst.evaluation.overall} to ${top.evaluation.overall}. That spread — not the ${average} average — is the thing to fix: you have the material for a strong answer and it does not arrive reliably.`
        : weakestDimension && weakestDimension.score < 55
          ? `You averaged ${average} across ${attempts.length} answers, and ${weakestDimension.label.toLowerCase()} was the consistent weak point at ${weakestDimension.score}. It held back every answer, not one of them.`
          : `You averaged ${average} across ${attempts.length} answers, with no single dimension dragging. The gains from here are in ${weakestDimension ? weakestDimension.label.toLowerCase() : "compression"}.`;

  return {
    answered: attempts.length,
    totalQuestions: session.questionIds.length,
    average,
    best: top ? { question: top.question, score: top.evaluation.overall } : null,
    weakest: worst ? { question: worst.question, score: worst.evaluation.overall } : null,
    dimensions,
    verdict,
    plan,
    improvement,
  };
}
