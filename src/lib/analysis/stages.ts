/**
 * The pipeline's stages, in execution order.
 *
 * Kept in its own module with no imports so the loading UI (a client
 * component) can name the real stages without pulling the server-only analysis
 * pipeline into the browser bundle.
 */
export const ANALYSIS_STAGES = [
  { key: "cv", label: "Reading your CV" },
  { key: "job", label: "Understanding the role" },
  { key: "skills", label: "Analysing required skills" },
  { key: "company", label: "Researching the company" },
  { key: "cohort", label: "Comparing candidate profiles" },
  { key: "recommendations", label: "Preparing recommendations" },
] as const;
