import type { Positioning } from "@/lib/types";
import { modelCohort, percentileFor } from "@/lib/scoring/engine";

/**
 * A fixed positioning sample for the marketing page.
 *
 * Computed with the same cohort model the product uses, so the chart on the
 * landing page is the real component fed real engine output — not a mockup
 * that can drift away from what the product actually renders.
 */
const SCORE = 78;
const ROLE_FIT = 74;

const THRESHOLD = { x: 68, y: 66 };

export const SAMPLE_POSITIONING: Positioning = {
  you: { x: SCORE, y: ROLE_FIT },
  cohort: modelCohort("hirelens:landing:stripe-payments", SCORE, ROLE_FIT),
  threshold: THRESHOLD,
  percentile: percentileFor(SCORE),
  thresholdPercentile: percentileFor(THRESHOLD.x),
  percentileGap: percentileFor(SCORE) - percentileFor(THRESHOLD.x),
  strongest: [
    { key: "experience", label: "Relevant experience", score: 91 },
    { key: "seniority", label: "Seniority", score: 88 },
  ],
  weakest: [
    { key: "industry", label: "Industry / domain", score: 52 },
    { key: "evidence", label: "Evidence quality", score: 61 },
  ],
  separators: [
    {
      title: "Stronger measurable impact",
      detail:
        "Only 38% of your achievement lines contain a number, so a reader cannot tell how big the work was.",
      dimension: "evidence",
    },
    {
      title: "Deeper evidence on the required stack",
      detail: "Kubernetes is listed in your skills section but never shown in a role.",
      dimension: "skills",
    },
    {
      title: "More direct industry experience",
      detail:
        "This role sits in payments; your background is in logistics and analytics.",
      dimension: "industry",
    },
  ],
};
