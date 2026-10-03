import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis } from "@/lib/db/store";
import { AnalysisReport } from "@/components/analysis/report";
import { Section } from "@/components/analysis/answer";
import { NextActionInline } from "@/components/app/next-action";
import { analysisAction } from "@/lib/next-action";
import { Reveal } from "@/components/motion/reveal";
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
 * The analysis.
 *
 * The body of this page — all five beats of it — lives in `AnalysisReport`,
 * because `/example` renders the same thing for signed-out visitors and the two
 * had each been maintaining their own copy of the section order. See that file
 * for what the beats are and what was collapsed into them.
 *
 * What stays here is the part that is genuinely different when you are signed
 * in: the recommendation is derived from *your* plan and *your* stored
 * analysis, and the closing block offers the three routes onward through the
 * product rather than a signup call to action.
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

  const rewrittenLines = analysis.cvSuggestions.filter(
    (suggestion) => suggestion.recommended !== suggestion.original,
  ).length;

  return (
    <AnalysisReport
      analysis={analysis}
      /*
        One recommendation, derived, instead of two static buttons.

        "Improve my CV" and "Prepare for interview" sat here side by side at the
        same weight on every analysis ever produced — the same pair whether ten
        points were recoverable or none. Two equal buttons is a question, and
        this page has just spent a screen answering one.
      */
      actions={<NextActionInline action={analysisAction(analysis, PLAN_LIMITS[user.plan].cvRewrite)} />}
    >
      <Reveal>
        <Section title="Next" tint="sky" icon="next">
          <div className="grid gap-2 sm:grid-cols-3">
            <NextRow
              href={`/analysis/${analysis.id}/cv`}
              title="Rewrite your CV for this job"
              detail={
                rewrittenLines
                  ? `${countOf(rewrittenLines, "line")} rewritten, each quoting the one it replaces.`
                  : "Review the wording against this job."
              }
            />
            <NextRow
              href={`/analysis/${analysis.id}/interview`}
              title="Prepare for the interview"
              detail={`${analysis.interview.questions.length} questions drawn from the gaps above.`}
            />
            <NextRow
              href={`/analysis/${analysis.id}/company`}
              title="Read the company"
              detail="What we could actually check about how they work, kept apart from what is only a guess."
            />
          </div>
        </Section>
      </Reveal>
    </AnalysisReport>
  );
}

/** A destination tile: three of them side by side, one per tab. */
function NextRow({
  href,
  title,
  detail,
}: {
  href: string;
  title: string;
  detail: string;
}) {
  return (
    <Link
      href={href}
      className={[
        "tile focus-ring group flex items-center gap-4 px-5 py-4",
        "transition-transform duration-[var(--dur-react)] ease-[var(--ease-snap)]",
        "hover:-translate-y-0.5",
      ].join(" ")}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-ink-strong">{title}</span>
        <span className="mt-1 block text-caption leading-relaxed text-ink-muted">
          {detail}
        </span>
      </span>
      {/*
        The chevron leans toward where the row goes.

        Two pixels, on hover only, on the one element in the row that means
        "onward". It is the cheapest possible statement that this is a
        destination and not a disclosure, and it costs nothing on touch, where
        the media query keeps it from firing on tap.
      */}
      <ChevronRight
        className="size-4 shrink-0 text-ink-subtle transition-transform duration-[var(--dur-react)] ease-[var(--ease-snap)] [@media(hover:hover)]:group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}
