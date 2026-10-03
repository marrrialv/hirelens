import "server-only";
import type { Application, Stage, User } from "@/lib/types";
import { SCHEMA_VERSION } from "@/lib/db/store";
import type { JsonDatabase } from "@/lib/db/json-backend";
import { parseCv } from "@/lib/parsing/cv-parser";
import { hashPassword } from "@/lib/auth/password";
import { runAnalysis } from "@/lib/analysis/run";
import { DEMO_CV, DEMO_JOB, DEMO_JOB_SECONDARY } from "./fixtures";

/**
 * The demo dataset.
 *
 * Seeded on first run so the product is explorable without signing up or
 * uploading anything. The headline analysis is produced by the real pipeline
 * (`useModel: false` keeps seeding hermetic and instant); the surrounding
 * application history is fixture data with a consistent, honest shape — the
 * dashboard statistics are computed from it rather than hard-coded.
 */

export const DEMO_EMAIL = "demo@hirelens.app";
export const DEMO_PASSWORD = "hirelens2026";

/**
 * Is the shared demo account available on this deployment?
 *
 * This exists because the demo account is a **published credential**: the
 * sign-in page printed the address and password on the page, and the account it
 * opens is on the Pro plan. On a public deployment that is unlimited free
 * access to every paid feature, billed to whoever owns the API key, on an
 * account any visitor can also empty.
 *
 * The rule mirrors `SESSION_SECRET` in `lib/auth/session.ts`: convenient in
 * development, a hard no in production unless someone deliberately turns it on.
 * `NODE_ENV` is the floor rather than the whole test, because Vercel preview
 * deployments build as production and are publicly reachable — a check like
 * `VERCEL_ENV !== "production"` would leave the credential live on every
 * preview URL.
 *
 * One flag governs both the seeding and the hint, so the page can never
 * advertise an account that does not exist, and no account can exist that the
 * page has not been told about.
 */
export function demoEnabled(): boolean {
  if (process.env.HIRELENS_DEMO === "1") return true;
  if (process.env.HIRELENS_DEMO === "0") return false;
  return process.env.NODE_ENV !== "production";
}
export const DEMO_USER_ID = "usr_demo_alex_morgan";
export const DEMO_ANALYSIS_ID = "anl_demo_stripe_payments";
export const DEMO_ANALYSIS_SECONDARY_ID = "anl_demo_cloudflare_platform";

const now = Date.now();
const daysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString();

interface Seed {
  company: string;
  role: string;
  location: string;
  score: number;
  stage: Stage;
  days: number;
  nextAction: string | null;
}

/**
 * Twelve applications averaging 76, with five reaching interview and one
 * offer. Deliberately mixed so the tracker shows a realistic search rather
 * than an implausible run of wins.
 */
const APPLICATION_SEEDS: Seed[] = [
  {
    company: "Stripe",
    role: "Senior Software Engineer, Payments Infrastructure",
    location: "New York / Remote",
    score: 84,
    stage: "interview",
    days: 6,
    nextAction: "System design round on Thursday — prepare the ledger sharding story",
  },
  {
    company: "Vercel",
    role: "Backend Engineer, Build Infrastructure",
    location: "Remote (US)",
    score: 91,
    stage: "offer",
    days: 2,
    nextAction: "Respond to the offer by Friday",
  },
  {
    company: "Cloudflare",
    role: "Systems Engineer, Edge Platform",
    location: "Austin, TX",
    score: 80,
    stage: "interview",
    days: 9,
    nextAction: "Recruiter screen follow-up — send availability",
  },
  {
    company: "Shopify",
    role: "Backend Engineer, Payments",
    location: "Remote (Canada/US)",
    score: 81,
    stage: "final",
    days: 4,
    nextAction: "Final panel next Tuesday",
  },
  {
    company: "Linear",
    role: "Backend Engineer",
    location: "Remote",
    score: 79,
    stage: "applied",
    days: 12,
    nextAction: "Follow up if no response by Friday",
  },
  {
    company: "Ramp",
    role: "Backend Engineer, Ledger",
    location: "New York, NY",
    score: 77,
    stage: "applied",
    days: 15,
    nextAction: null,
  },
  {
    company: "Datadog",
    role: "Software Engineer, Metrics Pipeline",
    location: "New York, NY",
    score: 74,
    stage: "applied",
    days: 18,
    nextAction: null,
  },
  {
    company: "Supabase",
    role: "Backend Engineer, Postgres",
    location: "Remote",
    score: 73,
    stage: "preparing",
    days: 1,
    nextAction: "Rewrite the ledger bullets before applying",
  },
  {
    company: "Airbnb",
    role: "Software Engineer, Payments",
    location: "San Francisco, CA",
    score: 72,
    stage: "rejected",
    days: 27,
    nextAction: null,
  },
  {
    company: "Render",
    role: "Platform Engineer",
    location: "Remote",
    score: 70,
    stage: "rejected",
    days: 31,
    nextAction: null,
  },
  {
    company: "Notion",
    role: "Software Engineer, Infrastructure",
    location: "San Francisco, CA",
    score: 68,
    stage: "interview",
    days: 8,
    nextAction: "Technical screen on Monday",
  },
  {
    company: "Figma",
    role: "Software Engineer, Backend",
    location: "San Francisco, CA",
    score: 63,
    stage: "rejected",
    days: 38,
    nextAction: null,
  },
];

const APPLIED_STAGES: Stage[] = [
  "applied",
  "assessment",
  "interview",
  "final",
  "offer",
  "rejected",
];

function buildApplications(
  analysisId: string,
  analysisScore: number,
  secondary: { id: string; score: number },
): Application[] {
  // Cloudflare is the third seed; it carries the second real analysis.
  const SECONDARY_INDEX = APPLICATION_SEEDS.findIndex(
    (seed) => seed.company === "Cloudflare",
  );

  return APPLICATION_SEEDS.map((seed, index) => {
    const created = daysAgo(seed.days + 4);
    const updated = daysAgo(seed.days);
    const hasApplied = APPLIED_STAGES.includes(seed.stage);
    // Applications backed by a real analysis must carry that analysis's actual
    // score rather than a fixture value that could drift away from it.
    const score =
      index === 0
        ? analysisScore
        : index === SECONDARY_INDEX
          ? secondary.score
          : seed.score;

    const timeline = [
      { at: created, label: "Analysed", detail: `Scored ${score}/100` },
      ...(hasApplied
        ? [{ at: daysAgo(seed.days + 2), label: "Applied", detail: null }]
        : []),
      ...(seed.stage === "interview" || seed.stage === "final" || seed.stage === "offer"
        ? [{ at: daysAgo(seed.days + 1), label: "Moved to interview", detail: null }]
        : []),
      ...(seed.stage === "offer"
        ? [{ at: updated, label: "Offer received", detail: null }]
        : []),
      ...(seed.stage === "rejected"
        ? [{ at: updated, label: "Rejected", detail: "No feedback given" }]
        : []),
    ];

    return {
      id: `app_demo_${index + 1}`,
      userId: DEMO_USER_ID,
      // Only Stripe and Cloudflare link to a full analysis — pretending all
      // twelve have one would be dishonest about the dataset.
      analysisId:
        index === 0 ? analysisId : index === SECONDARY_INDEX ? secondary.id : null,
      company: seed.company,
      role: seed.role,
      location: seed.location,
      score,
      stage: seed.stage,
      appliedAt: hasApplied ? daysAgo(seed.days + 2) : null,
      updatedAt: updated,
      nextAction: seed.nextAction,
      notes: "",
      timeline,
      sourceUrl: null,
    };
  });
}

export async function buildDemoDatabase(): Promise<JsonDatabase> {
  const parsedCv = parseCv(DEMO_CV, "alex-morgan-cv.pdf");

  const user: User = {
    id: DEMO_USER_ID,
    email: DEMO_EMAIL,
    name: parsedCv.name ?? "Alex Morgan",
    // Hashed with the same function real signups use — the demo account has no
    // special path through authentication.
    passwordHash: await hashPassword(DEMO_PASSWORD),
    provider: "password",
    createdAt: daysAgo(44),
    onboarded: true,
    plan: "pro",
    profile: {
      targetRole: "Senior Backend Engineer",
      yearsExperience: "6",
      location: "New York, NY",
      industries: ["Fintech / payments", "Developer tools / platform"],
      targetCompanies: ["Stripe", "Linear", "Ramp"],
    },
    cv: {
      fileName: "alex-morgan-cv.pdf",
      uploadedAt: daysAgo(40),
      text: DEMO_CV,
      parsed: parsedCv,
    },
    linkedin: null,
  };

  // Two analyses so the comparison view has something real to say. Both run
  // through the full pipeline; seeding never depends on network or an API key.
  const [analysis, secondary] = await Promise.all([
    runAnalysis({
      id: DEMO_ANALYSIS_ID,
      userId: DEMO_USER_ID,
      cv: parsedCv,
      jobText: DEMO_JOB,
      sourceUrl: null,
      useModel: false,
    }),
    runAnalysis({
      id: DEMO_ANALYSIS_SECONDARY_ID,
      userId: DEMO_USER_ID,
      cv: parsedCv,
      jobText: DEMO_JOB_SECONDARY,
      sourceUrl: null,
      useModel: false,
    }),
  ]);

  return {
    schemaVersion: SCHEMA_VERSION,
    users: [user],
    analyses: [
      // Stamped: these came out of the current engine a moment ago, so leaving
      // them unversioned would have the demo user rebuild both on first read.
      { ...analysis, createdAt: daysAgo(10), schemaVersion: SCHEMA_VERSION },
      { ...secondary, createdAt: daysAgo(9), schemaVersion: SCHEMA_VERSION },
    ],
    applications: buildApplications(analysis.id, analysis.score, secondary),
    simulations: [],
  };
}
