import type { ScoreBand } from "@/lib/types";
import { bandFor } from "./weights";

/**
 * One score, one colour, everywhere.
 *
 * Six components had independently invented their own thresholds — 80/65 in the
 * applications table and the board, 75/60 in the analysis header, 75/55/40 in
 * the score breakdown, a bare 75 in compare and in the simulator — none of them
 * agreeing with `bandFor`, which is the function that actually decides what the
 * product *calls* a score.
 *
 * The result was visible to any user in a single session: a 70 rendered as
 * plain ink on the applications list and as a positive tone on the analysis
 * page; a 62 was "caution" in the table and "neutral" in the header. A colour
 * that changes meaning between two screens is worse than no colour, because the
 * reader has already learned to trust it.
 *
 * Everything derives from `bandFor` so the encoding can never drift from the
 * label again.
 */

export type ScoreTone = "positive" | "neutral" | "caution" | "negative";

const BAND_TONE: Record<ScoreBand, ScoreTone> = {
  exceptional: "positive",
  strong: "positive",
  competitive: "neutral",
  stretch: "caution",
  "significant-gaps": "negative",
};

export function toneForScore(score: number): ScoreTone {
  return BAND_TONE[bandFor(score)];
}

/** Text colour for a score rendered as a number. */
export const SCORE_TEXT: Record<ScoreTone, string> = {
  positive: "text-positive",
  neutral: "text-ink-strong",
  caution: "text-caution",
  negative: "text-negative",
};

/** Fill for a bar or meter representing a score. */
export const SCORE_FILL: Record<ScoreTone, string> = {
  positive: "bg-positive",
  neutral: "bg-ink-strong",
  caution: "bg-caution",
  negative: "bg-negative",
};

/** Badge tone, matching the `Badge` primitive's own vocabulary. */
export const SCORE_BADGE: Record<ScoreTone, "positive" | "neutral" | "caution" | "negative"> = {
  positive: "positive",
  neutral: "neutral",
  caution: "caution",
  negative: "negative",
};

export function scoreTextClass(score: number): string {
  return SCORE_TEXT[toneForScore(score)];
}

export function scoreFillClass(score: number): string {
  return SCORE_FILL[toneForScore(score)];
}
