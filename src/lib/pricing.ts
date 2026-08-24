/**
 * Plans.
 *
 * No countdowns, no "3 people are viewing this", no struck-through fake
 * anchors. The yearly discount is a real discount and is stated plainly.
 */

export interface PricingPlan {
  id: "free" | "pro";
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
    tagline: "Enough to find out whether this is useful to you.",
    monthly: 0,
    yearlyMonthly: 0,
    highlight: {
      value: "1",
      unit: "analysis / month",
      note: "Enough to see where you stand",
    },
    features: [
      "1 job analysis per month",
      "Skill-by-skill CV match",
      "Basic company research",
      "5 likely interview questions",
    ],
    cta: "Start free",
    featured: false,
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "For an active search where every application matters.",
    monthly: 20,
    yearlyMonthly: 15,
    highlight: {
      value: "Unlimited",
      unit: "analyses",
      note: "Every feature, no caps",
    },
    features: [
      "Unlimited job analyses",
      "Full company intelligence with sources",
      "Job-specific CV optimisation",
      "Interview simulator with scored feedback",
      "Application tracking and timeline",
      "Personalised interview preparation",
    ],
    cta: "Go Pro",
    featured: true,
  },
];

export const FREE_ANALYSES_PER_MONTH = 1;

/** Feature comparison for the pricing page table. */
export const PLAN_COMPARISON: {
  group: string;
  rows: { label: string; free: string | boolean; pro: string | boolean }[];
}[] = [
  {
    group: "Analysis",
    rows: [
      { label: "Job analyses", free: "1 / month", pro: "Unlimited" },
      { label: "Competitiveness score", free: true, pro: true },
      { label: "Skill-by-skill match", free: true, pro: true },
      { label: "Candidate positioning", free: true, pro: true },
      { label: "Ranked improvements", free: "Top 1", pro: "All" },
      { label: "Score breakdown by dimension", free: false, pro: true },
    ],
  },
  {
    group: "Company research",
    rows: [
      { label: "Company overview", free: true, pro: true },
      { label: "Sourced hiring signals", free: false, pro: true },
      { label: "Interview themes", free: false, pro: true },
      { label: "Conversation topics", free: false, pro: true },
    ],
  },
  {
    group: "Preparation",
    rows: [
      { label: "Likely interview questions", free: "5", pro: "Unlimited" },
      { label: "Your strongest evidence per question", free: false, pro: true },
      { label: "Interview simulator", free: false, pro: true },
      { label: "Scored answer feedback", free: false, pro: true },
    ],
  },
  {
    group: "Applications",
    rows: [
      { label: "Application tracker", free: "Up to 3", pro: "Unlimited" },
      { label: "CV optimisation per job", free: false, pro: true },
      { label: "Search-level insights", free: false, pro: true },
    ],
  },
];
