import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis } from "@/lib/db/store";
import { AnalysisReport } from "@/components/analysis/report";
import { BreakdownHero } from "@/components/desk/breakdown-hero";
import { NextTiles } from "@/components/desk/next-tiles";
import { analysisAction } from "@/lib/next-action";
import { triage } from "@/lib/analysis/triage";
import { jobHeading } from "@/lib/types";
import { countOf } from "@/lib/utils";
import { PLAN_LIMITS } from "@/lib/pricing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const user = await requireUser();
  const analysis = await findAnalysis(id, user.id);
  return {
    title: analysis ? `${analysis.job.company} · ${analysis.job.title}` : "Analysis",
  };
}

/**
 * The full breakdown.
 *
 * The body — every section of the working — lives in `AnalysisReport`,
 * because `/example` renders the same thing for signed-out visitors. What
 * is different when you are signed in is the top and the bottom: it opens
 * with the hub's blue tile, carrying the one recommendation derived from
 * your plan and this analysis, and it closes on three tiles to the three
 * places you can take this job next.
 */
export default async function AnalysisPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const analysis = await findAnalysis(id, user.id);
  if (!analysis) notFound();

  const heading = jobHeading(analysis.job.company, analysis.job.title);
  const rewrittenLines = analysis.cvSuggestions.filter(
    (suggestion) => suggestion.recommended !== suggestion.original,
  ).length;

  return (
    <AnalysisReport
      analysis={analysis}
      hero={
        <BreakdownHero
          name={heading.title}
          role={heading.subtitle}
          band={analysis.band}
          triage={triage(analysis)}
          percentile={analysis.positioning.percentile}
          thresholdPercentile={analysis.positioning.thresholdPercentile}
          action={analysisAction(analysis, PLAN_LIMITS[user.plan].cvRewrite)}
        />
      }
    >
      <NextTiles
        tiles={[
          {
            href: `/analysis/${analysis.id}/cv`,
            tint: "sky",
            icon: "pen",
            title: "Rewrite your CV for this job",
            line: rewrittenLines
              ? `${countOf(rewrittenLines, "line")} rewritten, each shown beside the one it replaces.`
              : "Go through the wording against this job.",
          },
          {
            href: `/analysis/${analysis.id}/interview`,
            tint: "lavender",
            icon: "chat",
            title: "Practise the interview",
            line: `${countOf(analysis.interview.questions.length, "question")} drawn from the gaps above.`,
          },
          {
            href: `/analysis/${analysis.id}/company`,
            tint: "peach",
            icon: "building",
            title: "Read about the company",
            line: "What we could check about how they work, kept apart from what is a guess.",
          },
        ]}
      />
    </AnalysisReport>
  );
}
