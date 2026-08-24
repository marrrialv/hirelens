import "server-only";
import type { AnalysisResult } from "@/lib/types";
import { parseCv } from "@/lib/parsing/cv-parser";
import { runAnalysis } from "@/lib/analysis/run";
import { DEMO_CV, DEMO_JOB } from "./fixtures";
import { DEMO_ANALYSIS_ID, DEMO_USER_ID } from "./seed";

/**
 * The public example analysis.
 *
 * Computed on demand from the same fixtures and the same pipeline the product
 * uses, then memoised for the process lifetime. Deliberately independent of the
 * database so /example works on a cold deployment, and so the marketing example
 * can never drift from what the engine actually produces.
 */
let cached: Promise<AnalysisResult> | null = null;

export function getExampleAnalysis(): Promise<AnalysisResult> {
  cached ??= runAnalysis({
    id: DEMO_ANALYSIS_ID,
    userId: DEMO_USER_ID,
    cv: parseCv(DEMO_CV, "alex-morgan-cv.pdf"),
    jobText: DEMO_JOB,
    sourceUrl: null,
    // Keep the public example deterministic and dependency-free.
    useModel: false,
  });
  return cached;
}
