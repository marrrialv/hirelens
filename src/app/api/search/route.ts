import { NextResponse } from "next/server";
import { consume } from "@/lib/auth/rate-limit";
import { currentUser } from "@/lib/auth/session";
import { listAnalyses, listApplications } from "@/lib/db/store";
import { STAGE_LABEL } from "@/lib/types";

export const runtime = "nodejs";

export interface SearchHit {
  id: string;
  kind: "application" | "analysis";
  title: string;
  subtitle: string;
  href: string;
  score: number | null;
  meta: string | null;
}

/**
 * Search behind the command palette.
 *
 * Scoped to the signed-in user's own records. Ranking is simple and
 * predictable: a prefix match on the company name beats a substring match
 * anywhere else, because that is what people actually type.
 */
function rank(haystack: string, needle: string): number {
  const value = haystack.toLowerCase();
  if (!needle) return 1;
  if (value.startsWith(needle)) return 3;
  if (value.includes(` ${needle}`)) return 2;
  if (value.includes(needle)) return 1;
  return 0;
}

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ hits: [] });

  const rate = await consume("search", user.id);
  if (!rate.ok) {
    return NextResponse.json({ hits: [] }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } });
  }

  const query = (new URL(request.url).searchParams.get("q") ?? "")
    .trim()
    .toLowerCase();

  const [applications, analyses] = await Promise.all([
    listApplications(user.id),
    listAnalyses(user.id),
  ]);

  const hits: (SearchHit & { _rank: number })[] = [];

  for (const application of applications) {
    const score = Math.max(
      rank(application.company, query) * 2,
      rank(application.role, query),
    );
    if (query && score === 0) continue;
    hits.push({
      _rank: score,
      id: application.id,
      kind: "application",
      title: application.company,
      subtitle: application.role,
      href: `/applications/${application.id}`,
      score: application.score,
      meta: STAGE_LABEL[application.stage],
    });
  }

  // Only surface analyses that aren't already represented by an application,
  // so the palette doesn't show the same job twice under two labels.
  const trackedAnalysisIds = new Set(
    applications.map((application) => application.analysisId).filter(Boolean),
  );

  for (const analysis of analyses) {
    if (trackedAnalysisIds.has(analysis.id)) continue;
    const score = Math.max(
      rank(analysis.job.company, query) * 2,
      rank(analysis.job.title, query),
    );
    if (query && score === 0) continue;
    hits.push({
      _rank: score,
      id: analysis.id,
      kind: "analysis",
      title: analysis.job.company,
      subtitle: analysis.job.title,
      href: `/analysis/${analysis.id}`,
      score: analysis.score,
      meta: "Analysis",
    });
  }

  hits.sort((a, b) => b._rank - a._rank || (b.score ?? 0) - (a.score ?? 0));

  return NextResponse.json({
    hits: hits.slice(0, 8).map(({ _rank, ...hit }) => hit),
  });
}
