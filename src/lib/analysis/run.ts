import type { AnalysisResult, CompanyIntel, ParsedCv, ParsedJob, ScoreBand } from "@/lib/types";
import { BAND_LABEL } from "@/lib/types";
import { parseJob } from "@/lib/parsing/job-parser";
import {
  bandFor,
  buildImprovements,
  buildPositioning,
  scoreApplication,
} from "@/lib/scoring/engine";
import { researchCompany } from "@/lib/research/company";
import { generateQuestions, questionsToAsk } from "@/lib/interview/questions";
import { buildRewrites, rewriteIntroducesFacts } from "./rewrite";
import { enforceSpecificity } from "./specificity";
import { rewriteBullets, writeVerdict } from "@/lib/ai/provider";
import type { StageEvent } from "./stages";
import { countOf } from "@/lib/utils";
import { reportError } from "@/lib/observability";

/**
 * The analysis pipeline.
 *
 * Stage order matters and is mirrored by the loading UI, so what the candidate
 * watches is what is actually happening:
 *
 *   1. Parse the CV        (already done at upload time)
 *   2. Parse the listing
 *   3. Compare and score   — deterministic, explainable
 *   4. Research the company
 *   5. Generate questions
 *   6. Write recommendations
 *
 * Only steps 6 and the headline sentence involve a model, and both fall back to
 * deterministic copy when none is configured.
 */

export interface RunAnalysisInput {
  id: string;
  userId: string;
  cv: ParsedCv;
  /** Either raw pasted text, or text already fetched from a URL. */
  jobText: string;
  sourceUrl: string | null;
  /** Set false for the demo seed so builds stay hermetic and fast. */
  useModel?: boolean;
  /**
   * Called as each stage *finishes*, with what it found.
   *
   * The loading UI is downstream of this and nothing else — there is no timer
   * anywhere in the client. That means a step which is slow shows as slow, and
   * a step which is skipped is never reported as done.
   *
   * Optional: the demo seed and the tests run the pipeline without a listener.
   */
  onStage?: (event: StageEvent) => void;
}

/**
 * Each band writes the whole opening sentence around the role phrase. Slotting
 * one role string into a shared template forces every band into the same
 * grammar, which is where sentences like "This is a stretch for you: this X
 * role at Y" come from.
 */
const BAND_OPENER: Record<ScoreBand, (role: string) => string> = {
  exceptional: (role) => `You are an exceptional match for ${role}.`,
  strong: (role) => `You are a strong candidate for ${role}.`,
  competitive: (role) => `You are competitive for ${role}.`,
  stretch: (role) => `${capitalise(role)} is a stretch for you.`,
  "significant-gaps": (role) =>
    `There are significant gaps between your CV and ${role}.`,
};

function deterministicSummary(
  job: ParsedJob,
  score: number,
  gaps: string[],
  topImprovement: string | null,
): string {
  const band = bandFor(score);
  // A listing whose title could not be read is "this role", not "this Role role".
  const role =
    job.title === "Role" ? `this role at ${job.company}` : `this ${job.title} role at ${job.company}`;

  const holdingBack = gaps.length
    ? `${gaps.length === 1 ? "One thing is" : `${Math.min(gaps.length, 3)} things are`} holding you back. Most significantly: ${gaps[0]}`
    : "Nothing significant is holding you back.";

  return [
    BAND_OPENER[band](role),
    holdingBack,
    topImprovement
      ? `The highest-impact change available to you is to ${lowerFirst(topImprovement)}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Lowercase only the first character, preserving acronyms like AWS and CV. */
function lowerFirst(value: string): string {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export async function runAnalysis(input: RunAnalysisInput): Promise<AnalysisResult> {
  const { id, userId, cv, jobText, sourceUrl, useModel = true, onStage } = input;

  /*
   * Reported after the work, never before.
   *
   * Each note is read off the result that was just produced, so the checklist
   * the candidate is watching reports real findings — "9 requirements",
   * "4 evidenced" — as they land. Nothing here is written in advance.
   */
  const report = (key: StageEvent["key"], note?: string) => onStage?.({ key, note });

  const job = parseJob(jobText, sourceUrl);
  report(
    "job",
    `${job.title} · ${countOf(job.requirements.length, "requirement")}`,
  );

  const breakdown = scoreApplication(job, cv);
  const evidenced = breakdown.skillRows.filter((row) => row.match !== "missing").length;
  report(
    "match",
    `${evidenced} of ${countOf(breakdown.skillRows.length, "thing")} it asks for are in your CV`,
  );

  const improvements = buildImprovements(job, cv, breakdown);
  const positioning = buildPositioning(job, breakdown, id);
  report(
    "gaps",
    breakdown.gaps.length
      ? `${countOf(breakdown.gaps.length, "gap")} found · scored ${breakdown.score}/100`
      : `No significant gaps · scored ${breakdown.score}/100`,
  );

  /*
   * Company research is the one stage the analysis can do without.
   *
   * Everything before it — the requirement map, the score, the gaps — is
   * finished by this point, and everything after it is derived from the CV and
   * the listing. Research adds context; it is not load-bearing. Letting a fault
   * in it discard work that has already succeeded would be the worst trade in
   * the pipeline, so it degrades to the listing-derived intel that the
   * no-record path already returns for every company we have never heard of.
   *
   * This is the "analysis partially fails" case, and the answer is that the
   * user gets the analysis, with the one section that could not be built
   * falling back to what the listing itself supports.
   */
  let company: CompanyIntel;
  try {
    company = await researchCompany(job);
  } catch (error) {
    reportError("analysis", error, { stage: "company", company: job.company });
    company = {
      company: job.company,
      summary:
        "We couldn't build the company section for this analysis. Everything else on this page is unaffected — it is derived from the listing and your CV.",
      hasDeepResearch: false,
      sources: [],
      values: [],
      hiringSignals: [],
      commonBackgrounds: [],
      interviewSignals: [],
      conversationTopics: [],
      watchOuts: [],
    };
  }

  report(
    "company",
    company.hasDeepResearch
      ? `Profile found for ${company.company}`
      : `No profile on file — working from the listing`,
  );

  const questions = generateQuestions(job, cv, company, breakdown.skillRows);
  const band = bandFor(breakdown.score);

  // Nothing generic reaches the user. In development this throws at the point
  // of generation so a regression is impossible to miss; in production the
  // offending item is dropped instead.
  const vetted = enforceSpecificity({
    improvements,
    skillRows: breakdown.skillRows,
    questions,
  });
  report(
    "questions",
    `${countOf(vetted.questions.length, "question")} taken from this job`,
  );

  /* --- Recommendations: model-written where available, guarded always --- */

  let cvSuggestions = buildRewrites(cv, job);

  if (useModel) {
    const requiredSkills = job.requirements
      .filter((requirement) => requirement.importance === "required")
      .map((requirement) => requirement.label);

    const modelRewrites = await rewriteBullets(
      cvSuggestions.map((suggestion) => suggestion.original),
      `${job.title} at ${job.company}`,
      requiredSkills,
    );

    if (modelRewrites) {
      cvSuggestions = cvSuggestions.map((fallback) => {
        const candidate = modelRewrites.find(
          (rewrite) => rewrite.original.trim() === fallback.original.trim(),
        );
        // Reject any rewrite that introduced a number or a name the candidate
        // never wrote. Fabricating CV content is the one failure we will not
        // ship, so the deterministic version wins by default.
        if (!candidate || rewriteIntroducesFacts(fallback.original, candidate.recommended)) {
          return fallback;
        }
        return {
          original: fallback.original,
          recommended: candidate.recommended,
          why: candidate.why,
          needsInput: candidate.needsInput,
          inputNeeded: candidate.inputNeeded,
        };
      });
    }
  }

  const fallbackSummary = deterministicSummary(
    job,
    breakdown.score,
    breakdown.gaps,
    vetted.improvements[0]?.title ?? null,
  );

  const summary = useModel
    ? ((await writeVerdict({
        role: job.title,
        company: job.company,
        score: breakdown.score,
        band: BAND_LABEL[band],
        percentile: positioning.percentile,
        strengths: breakdown.strengths,
        gaps: breakdown.gaps,
        topImprovement: vetted.improvements[0]?.title ?? null,
      })) ?? fallbackSummary)
    : fallbackSummary;

  /*
   * Last, and after the model calls rather than before them.
   *
   * `writeVerdict` and `rewriteBullets` are the slowest part of the run when a
   * provider is configured. Reporting this stage earlier would leave the
   * candidate watching a completed checklist during the longest wait in the
   * pipeline, which is the exact failure the timed version had.
   */
  report(
    "recommendations",
    `${countOf(vetted.improvements.length, "change")}, ranked by impact`,
  );

  return {
    id,
    createdAt: new Date().toISOString(),
    userId,
    job,
    cvSnapshot: {
      name: cv.name,
      fileName: cv.fileName,
      totalYears: cv.totalYears,
      topSkills: cv.skills.slice(0, 8).map((skill) => skill.label),
    },
    score: breakdown.score,
    band,
    headline: BAND_LABEL[band],
    summary,
    dimensions: breakdown.dimensions,
    skillRows: vetted.skillRows,
    strengths: breakdown.strengths,
    gaps: breakdown.gaps,
    improvements: vetted.improvements,
    positioning,
    company,
    interview: {
      questions: vetted.questions,
      questionsToAsk: questionsToAsk(job, company),
    },
    cvSuggestions,
  };
}
