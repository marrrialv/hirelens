/**
 * Plans.
 *
 * No countdowns, no "3 people are viewing this", no struck-through fake
 * anchors. The yearly discount is a real discount and is stated plainly.
 */

import type { PlanId } from "@/lib/types";

export interface PricingPlan {
  id: PlanId;
  name: string;
  tagline: string;
  monthly: number;
  yearlyMonthly: number;
  /**
   * The one quantity that decides the plan, shown in its own inset panel.
   *
   * Every plan comparison eventually collapses to a single number someone is
   * actually choosing between; putting it in a box of its own means a reader can
   * decide without reading the feature list underneath.
   */
  highlight: { value: string; unit: string; note: string };
  features: string[];
  cta: string;
  featured: boolean;
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "free",
    name: "Free",
    tagline: "See what your CV proves for a job, and the gaps that matter most.",
    monthly: 0,
    yearlyMonthly: 0,
    highlight: {
      value: "1",
      unit: "X-Ray / month",
      note: "The full report, every requirement",
    },
    features: [
      "1 Application X-Ray a month",
      "Strong, partial and missing evidence for every requirement",
      "Your most important gaps, ranked, with what to change",
      "Career DNA: what your whole career proves, and which gap to close first",
      "Company research with sources",
      "5 likely interview questions",
      "Application tracker",
    ],
    cta: "Get started",
    featured: false,
  },
  {
    id: "plus",
    name: "Plus",
    tagline: "Improve your CV for every job you apply to, and prepare for the questions.",
    monthly: 15,
    yearlyMonthly: 11,
    highlight: {
      value: "10",
      unit: "X-Rays / month",
      note: "With CV improvements for each job",
    },
    features: [
      "10 Application X-Rays a month",
      "CV improvements for each job: accept, edit or dismiss each change",
      "Every likely interview question",
      "Your strongest evidence per question",
    ],
    cta: "Upgrade to Plus",
    featured: false,
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "Practise interviews out loud, for as many jobs as you want to check.",
    monthly: 39,
    yearlyMonthly: 29,
    highlight: {
      value: "Unlimited",
      unit: "X-Rays",
      note: "Every feature, no caps",
    },
    features: [
      "Unlimited Application X-Rays",
      "Interview simulator: answer out loud, get scored feedback",
      "Personalised interview preparation",
    ],
    cta: "Upgrade to Pro",
    featured: true,
  },
];

/**
 * What each plan unlocks — the single source every gate reads.
 *
 * `null` means no cap. Three gates exist in the product: analyses per
 * month (checked in /api/analyze and shown on /analyze), the CV rewrite
 * (the analysis CV tab), and the interview simulator (the simulator page
 * and /api/interview). Add a gate here and add the row to the table below;
 * add a row and add the gate. Never one without the other.
 */
export const PLAN_LIMITS: Record<
  PlanId,
  { analysesPerMonth: number | null; questions: number | null; cvRewrite: boolean; simulator: boolean }
> = {
  free: { analysesPerMonth: 1, questions: 5, cvRewrite: false, simulator: false },
  plus: { analysesPerMonth: 10, questions: null, cvRewrite: true, simulator: false },
  pro: { analysesPerMonth: null, questions: null, cvRewrite: true, simulator: true },
};

export const PLAN_ORDER: PlanId[] = ["free", "plus", "pro"];

export function planFor(id: PlanId): PricingPlan {
  return PRICING_PLANS.find((plan) => plan.id === id) ?? PRICING_PLANS[0];
}

/** Analyses left this month, or null when the plan has no cap. */
export function analysesRemaining(plan: PlanId, usedThisMonth: number): number | null {
  const cap = PLAN_LIMITS[plan].analysesPerMonth;
  return cap === null ? null : Math.max(0, cap - usedThisMonth);
}

export const FREE_ANALYSES_PER_MONTH = PLAN_LIMITS.free.analysesPerMonth as number;

/**
 * Feature comparison for the pricing page table.
 *
 * ## Every row here is enforced in code
 *
 * Four rows previously were not. The table promised "Application tracker: up to
 * 3", "Ranked improvements: Top 1", and put the score breakdown and sourced
 * hiring signals behind Pro — and no code applied any of them. Free users got
 * all four in full.
 *
 * Nobody was harmed by receiving more than they were promised, but the table is
 * the document people hold you to, and a pricing page that misdescribes the
 * product is the wrong thing to be wrong about. The rows now say what the code
 * does. The alternative — adding four gates in launch week to make the page
 * true — is the riskier direction, and a more generous free tier is not the
 * problem worth solving today.
 *
 * If you add a gate, add the row. If you add a row, add the gate.
 */
export const PLAN_COMPARISON: {
  group: string;
  rows: { label: string; free: string | boolean; plus: string | boolean; pro: string | boolean }[];
}[] = [
  {
    group: "Analysis",
    rows: [
      { label: "Job analyses", free: "1 a month", plus: "10 a month", pro: "Unlimited" },
      { label: "Competitiveness score", free: true, plus: true, pro: true },
      { label: "Skill-by-skill match", free: true, plus: true, pro: true },
      { label: "Candidate positioning", free: true, plus: true, pro: true },
      { label: "Ranked improvements", free: true, plus: true, pro: true },
      { label: "Score breakdown by dimension", free: true, plus: true, pro: true },
    ],
  },
  {
    group: "Company research",
    rows: [
      { label: "Company overview", free: true, plus: true, pro: true },
      { label: "Sourced hiring signals", free: true, plus: true, pro: true },
      { label: "Interview themes", free: true, plus: true, pro: true },
      { label: "Conversation topics", free: true, plus: true, pro: true },
    ],
  },
  {
    group: "Preparation",
    rows: [
      { label: "Likely interview questions", free: "5", plus: "All", pro: "All" },
      { label: "Your strongest evidence per question", free: false, plus: true, pro: true },
      { label: "Interview simulator", free: false, plus: false, pro: true },
      { label: "Scored answer feedback", free: false, plus: false, pro: true },
    ],
  },
  {
    group: "Applications",
    rows: [
      { label: "Application tracker", free: true, plus: true, pro: true },
      { label: "CV optimisation per job", free: false, plus: true, pro: true },
      { label: "Career DNA", free: true, plus: true, pro: true },
    ],
  },
];
