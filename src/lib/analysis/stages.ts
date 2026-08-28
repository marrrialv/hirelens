/**
 * The pipeline's stages, in execution order.
 *
 * ## These are emitted, not timed
 *
 * This list used to drive a `setTimeout` chain in two different components:
 * six labels ticked green on delays of `[420, 700, 900, 1500, 1100, 1400]`,
 * with no connection to the server whatsoever. A fast request showed a
 * checklist still working after the answer had arrived; a slow one showed six
 * green ticks and then sat there, having claimed the work was finished while
 * it was still being done.
 *
 * Every tick now comes from the server, sent as the step it names actually
 * returns. A stage is *current* because the one before it reported in, and
 * *complete* because it reported in itself. Neither state can be reached by
 * waiting.
 *
 * ## Why "Reading your CV" is not here
 *
 * The candidate's CV is parsed once, at upload, and stored parsed. This run
 * reads a data structure. Listing it as a stage of the analysis would be
 * describing work that already happened, which is the same lie in a different
 * place — so the CV upload keeps its own honest progress and this list starts
 * with the listing.
 *
 * Kept free of imports so the loading UI, which is a client component, can
 * name the real stages without pulling the server-only pipeline into the
 * browser bundle.
 */

export type StageKey =
  | "job"
  | "match"
  | "gaps"
  | "company"
  | "questions"
  | "recommendations";

export interface StageDefinition {
  key: StageKey;
  /** Present tense, because it is shown while the step is running. */
  label: string;
  /**
   * What the step is doing, shown only while it is the current one. Describes
   * method rather than findings — findings arrive with the event.
   */
  detail: string;
}

export const ANALYSIS_STAGES: readonly StageDefinition[] = [
  {
    key: "job",
    label: "Reading the listing",
    detail: "Separating requirements from responsibilities and perks.",
  },
  {
    key: "match",
    label: "Matching your experience to each requirement",
    detail: "Looking for a line in your CV that evidences each one.",
  },
  {
    key: "gaps",
    label: "Working out which gaps cost you most",
    detail: "Weighting each unmet requirement by how much it moves the score.",
  },
  {
    key: "company",
    label: "Researching the company",
    detail: "Checking what we know about them beyond the listing.",
  },
  {
    key: "questions",
    label: "Drafting interview questions from your gaps",
    detail: "Questions specific to what this listing asks and your CV shows.",
  },
  {
    key: "recommendations",
    label: "Writing your recommendations",
    detail: "Ordering the changes by points gained per minute of effort.",
  },
] as const;

/**
 * A completed stage, with what it actually found.
 *
 * `note` is derived from the step's own result — the number of requirements
 * parsed, the number evidenced — so the running list reports real findings as
 * they land rather than narrating a script. It is optional because a step is
 * allowed to have nothing quotable to say.
 */
export interface StageEvent {
  key: StageKey;
  note?: string;
}

/** The wire format of `/api/analyze`, one JSON object per line. */
export type AnalysisStreamMessage =
  | ({ type: "stage" } & StageEvent)
  | {
      type: "done";
      analysisId: string;
      applicationId: string;
      score: number;
      company: string;
      role: string;
    }
  | { type: "error"; error: string; hint: string | null };
