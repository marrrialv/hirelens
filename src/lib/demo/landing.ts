import "server-only";
import { getExampleAnalysis } from "./example";
import type { MatchStrength } from "@/lib/types";
import { logoFor, type CompanyLogo } from "@/lib/company-logo";

/**
 * What the landing page's demonstrations show, taken from a real X-Ray.
 *
 * The demos on the landing page do not illustrate the product with numbers
 * someone wrote for a slide: they replay the engine's own output for the
 * sample CV against the sample Stripe listing — the same analysis the
 * Example page shows in full. The rows, the CV lines, the score, the
 * rewrites and the interview question are all read from it here.
 */

export type DemoStatus = "strong" | "partial" | "listed" | "missing";

export interface LandingDemo {
  company: string;
  role: string;
  score: number;
  /** The requirement rows the live X-Ray steps through, in display order:
   *  the skill checked, and the CV line that shows it, if any. */
  rows: { id: string; requirement: string; status: DemoStatus; evidence: string | null }[];
  /** The whole report's tally, for the line under the result. */
  totals: { requirements: number; strong: number; partial: number; missing: number; nice: number };
  /** Real rewrites of real CV lines, with what only the user can supply. */
  fixes: { before: string; after: string; needs: string }[];
  /** One interview question the engine wrote for this listing. */
  question: string;
  /** Companies on the demo account's board, with their marks. */
  board: { company: string; logo: CompanyLogo | null }[];
}

const statusOf = (match: MatchStrength): DemoStatus =>
  match === "strong" ? "strong" : match === "missing" ? "missing" : match === "needs-evidence" ? "listed" : "partial";

/** Cut at a word boundary, so a quote never ends mid-word. */
function trim(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}

export async function landingDemo(): Promise<LandingDemo> {
  const a = await getExampleAnalysis();
  const required = a.skillRows.filter((r) => r.importance === "required");

  /* A rhythm the eye can follow: shown, partly shown, missing, again. Two
     missing rows from different lines of the listing, so the gaps read as
     two different things; the degree is left out, as it is no CV fix. */
  const take = (status: DemoStatus) => required.filter((r) => statusOf(r.match) === status);
  const strong = take("strong").slice(0, 2);
  const partial = [...take("partial").slice(0, 1), ...take("listed").slice(0, 1)];
  const missing = take("missing")
    .filter((r) => !/degree/i.test(r.skill))
    .filter((r, i, all) => all.findIndex((o) => o.requirement.quote === r.requirement.quote) === i)
    .slice(0, 2);
  const order = [strong[0], partial[0], missing[0], strong[1], partial[1], missing[1]].filter(Boolean);

  const rows = order.map((r, i) => ({
    id: `${i}-${r.canonical}`,
    requirement: r.skill.charAt(0).toUpperCase() + r.skill.slice(1),
    status: statusOf(r.match),
    evidence: r.candidateEvidence[0]?.quote ? trim(r.candidateEvidence[0].quote, 84) : null,
  }));

  /* Counted the way the report counts them: required requirements by
     evidence, and nice-to-haves on their own, so the four add up. */
  const totals = {
    requirements: a.skillRows.length,
    strong: required.filter((r) => r.match === "strong").length,
    partial: required.filter((r) => ["partial", "weak", "needs-evidence"].includes(r.match)).length,
    missing: required.filter((r) => r.match === "missing").length,
    nice: a.skillRows.length - required.length,
  };

  const fixes = a.cvSuggestions
    .filter((s) => s.original && s.recommended && s.original !== s.recommended)
    .sort((x, y) => Number(/^Responsible/.test(y.original)) - Number(/^Responsible/.test(x.original)))
    .slice(0, 2)
    .map((s) => ({
      before: s.original,
      after: s.recommended,
      needs: (s as { inputNeeded?: string }).inputNeeded ?? "",
    }));

  return {
    company: a.job.company,
    role: a.job.title,
    score: a.score,
    rows,
    totals,
    fixes,
    question: a.interview.questions[0]?.question ?? "",
    board: ["Stripe", "Cloudflare", "Linear", "Vercel"].map((company) => ({ company, logo: logoFor(company) })),
  };
}
