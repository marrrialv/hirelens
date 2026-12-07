import type { DimensionKey, ScoreBand } from "@/lib/types";

/**
 * The scoring model, in one place.
 *
 * Weights are configuration, not magic constants buried in the engine — they
 * are surfaced verbatim in the "How this score is calculated" panel so a
 * candidate can always see what moved the number.
 */

export interface DimensionConfig {
  key: DimensionKey;
  label: string;
  weight: number;
  description: string;
}

export const DIMENSIONS: DimensionConfig[] = [
  {
    key: "skills",
    label: "Skills",
    weight: 0.3,
    description:
      "How many of the skills this job asks for appear in your CV, and how strongly each one is backed up.",
  },
  {
    key: "experience",
    label: "Relevant experience",
    weight: 0.25,
    description:
      "Your years of relevant experience, against the range this job asks for.",
  },
  {
    key: "responsibility",
    label: "The work itself",
    weight: 0.15,
    description:
      "How much of what this job is responsible for you have actually done before.",
  },
  {
    key: "seniority",
    label: "Seniority",
    weight: 0.1,
    description:
      "How close your current level is to the level they are hiring at.",
  },
  {
    key: "industry",
    label: "Industry / domain",
    weight: 0.1,
    description: "Whether you have worked on this kind of problem before.",
  },
  {
    key: "education",
    label: "Education & qualifications",
    weight: 0.05,
    description:
      "Degrees, licences and certificates — scored only when the job asks for one.",
  },
  {
    key: "evidence",
    label: "How it is written",
    weight: 0.05,
    description:
      "Whether your lines say what changed and how big it was, rather than what you were responsible for.",
  },
];

export const WEIGHTS: Record<DimensionKey, number> = Object.fromEntries(
  DIMENSIONS.map((dimension) => [dimension.key, dimension.weight]),
) as Record<DimensionKey, number>;

/** Relative pull of each requirement class inside the skills dimension. */
export const IMPORTANCE_WEIGHT = {
  required: 1,
  preferred: 0.4,
} as const;

/** How much credit each match strength earns. */
export const MATCH_CREDIT = {
  strong: 1,
  partial: 0.7,
  "needs-evidence": 0.35,
  weak: 0.3,
  missing: 0,
} as const;

export function bandFor(score: number): ScoreBand {
  if (score >= 88) return "exceptional";
  if (score >= 75) return "strong";
  if (score >= 62) return "competitive";
  if (score >= 48) return "stretch";
  return "significant-gaps";
}

/**
 * Map a score to a position within the modelled candidate distribution.
 *
 * This is a logistic curve fitted so a mid-70s application sits around the
 * top quartile. It describes *modelled* profiles only — we have no access to
 * real applicant pools, and the UI says so.
 */
export function percentileFor(score: number): number {
  const percentile = 100 / (1 + Math.exp(-(score - 58) / 11));
  return Math.round(Math.min(97, Math.max(3, percentile)));
}

/**
 * Is this requirement a credential rather than a skill?
 *
 * Credentials are requirements, but they are not things you worked *with*, and
 * every template that inlines a requirement into a sentence assumes they are.
 * A degree dropped into one produces "How have you worked with Bachelor's
 * degree in Computer Science" as an interview question, and "If you have used
 * Master's Degree in Finance at all — a migration, an on-call rotation, a side
 * project — name it with specifics" as advice. Both are nonsense, and both were
 * shipping.
 *
 * A credential is either held or not. There is no experience to describe and no
 * way to write around the gap — the honest advice is different in kind, not
 * just in wording.
 *
 * This lived inside `interview/questions.ts`, where it fixed the question and
 * left the advice broken. One definition, so a requirement cannot be a
 * credential on one screen and a skill on the next.
 */
const CREDENTIAL =
  /\b(degrees?|bachelor|master|mba|phd|doctorate|diploma|certifi\w*|licen[cs]\w*|accredited|bar\s+admission|jd|cpa|cfa|qualifications?|cscs|cpcs|ipaf|pasma|sia)\b/i;

export function isCredential(requirement: string): boolean {
  return CREDENTIAL.test(requirement);
}
