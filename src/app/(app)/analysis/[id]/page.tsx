import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis } from "@/lib/db/store";
import { Section } from "@/components/analysis/answer";
import { VerdictPanels } from "@/components/analysis/verdict-panels";
import { StrengthsAndMap } from "@/components/analysis/strengths";
import { Problems } from "@/components/analysis/problems";
import { ImpactPlan } from "@/components/analysis/impact-plan";
import { ScoreComposition } from "@/components/analysis/score-composition";
import { ScoreBreakdown } from "@/components/analysis/score-breakdown";
import { NextActionInline } from "@/components/app/next-action";
import { analysisAction } from "@/lib/next-action";
import { Reveal } from "@/components/motion/reveal";
import { countOf } from "@/lib/utils";
import {
  buildFindings,
  byEffort,
  byImpact,
  deriveSignals,
  headlineFor,
  summarise,
} from "@/lib/analysis/findings";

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
 * ## Five moves, in the order a person actually asks
 *
 *   1. **The answer**        the score, the band, and one sentence naming the
 *                            single thing most responsible for it
 *   2. **Where points went** seven dimensions as one row of bars — why, at a
 *                            glance, with no prose
 *   3. **Three problems**    exactly three, large and ranked, each opening to
 *                            the listing's words, your CV's words, how it
 *                            reads, and what to do
 *   4. **What to change**    the same findings reordered by points-per-minute,
 *                            with a projection that moves as you select
 *   5. **Next**              three routes
 *
 * ## What was deleted and why
 *
 * A seven-section report, then a four-section one. Both were documents: a
 * column of equally-weighted blocks that had to be read from the top. The
 * problem was never the styling — it was that the page treated every fact as
 * equally important and made the reader do the ranking.
 *
 * Three specific things changed the feel:
 *
 * - **The chrome collapsed to one floating toolbar.** A decorative gradient
 *   band plus a row of underlined tabs is web furniture; an app has a toolbar
 *   and the content starts under it.
 * - **Eight findings became three.** Eight is a list you scan and feel bad
 *   about. Three is a verdict. The rest is one tap away and honestly counted.
 * - **The prose went into disclosure.** Nothing on the first screen argues; it
 *   states. The argument is behind the finding it belongs to.
 *
 * Every requirement is still read exactly once, and nothing measured has been
 * dropped — the seven-dimension arithmetic is folded into an appendix at the
 * bottom, because a score nobody can audit is a score nobody should trust.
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

  const findings = buildFindings(analysis);
  const summary = summarise(analysis, findings);
  const ranked = byImpact(findings);
  const plan = byEffort(findings);
  const signals = deriveSignals(analysis, findings);
  const headline = headlineFor(ranked, summary);
  const rewrittenLines = analysis.cvSuggestions.filter(
    (suggestion) => suggestion.recommended !== suggestion.original,
  ).length;

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      {/*
        What the parser could not read, before the score rather than after it.
        A score presented without its own limits is the most misleading thing
        this page can do, and once someone has read the number a footnote does
        not travel back up the page.
      */}
      {analysis.job.warnings?.length ? (
        <div className="mb-10 flex items-start gap-3 rounded-xl bg-caution-soft px-4 py-3.5">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-caution" />
          <div className="min-w-0 space-y-1">
            <p className="text-body text-ink-strong">
              How much of this listing we could read
            </p>
            {analysis.job.warnings.map((warning) => (
              <p key={warning} className="text-caption leading-relaxed text-ink-muted">
                {warning}
              </p>
            ))}
          </div>
        </div>
      ) : null}

      {/* 1 + 2 — THE ANSWER, AND WHERE THE POINTS WENT */}
      <VerdictPanels
        score={analysis.score}
        band={analysis.band}
        ceiling={summary.ceiling}
        headline={headline}
        dimensions={analysis.dimensions}
        percentile={analysis.positioning.percentile}
        thresholdPercentile={analysis.positioning.thresholdPercentile}
        summary={summary}
        signals={signals}
        /*
          One recommendation, derived, instead of two static buttons.

          "Improve my CV" and "Prepare for interview" sat here side by side at
          the same weight on every analysis ever produced — the same pair
          whether ten points were recoverable or none. Two equal buttons is a
          question, and this page has just spent a screen answering one.
        */
        actions={<NextActionInline action={analysisAction(analysis, user.plan === "pro")} />}
      />

      {/*
        What is working, and the proof the whole CV was read.

        This sits before the problems deliberately. A reader who meets three
        failures first reads everything after them defensively, and the engine
        knows perfectly well what their CV answers — withholding it made the
        analysis harsher than the data.
      */}
      <Reveal>
        <div className="mt-16">
          <StrengthsAndMap analysis={analysis} />
        </div>
      </Reveal>

      {/* 3 — THE THREE BIGGEST PROBLEMS, WITH THE EVIDENCE UNDER EACH */}
      <Reveal>
        <Section
          title={
            ranked.length >= 3
              ? "Your three biggest problems"
              : ranked.length
                ? "What's costing you"
                : "Nothing is costing you"
          }
          /*
            Says what it counts.

            This read "11 of 12 requirements" directly below a panel reading
            "Requirements you address 4/12". Both figures were correct and they
            answer different questions — one counts what the CV addresses at any
            strength, the other counts what still has work in it — but stacked
            on one page under bare labels they read as arithmetic that does not
            add up. Naming the second one closes it.
          */
          aside={
            ranked.length
              ? `${ranked.length} of ${summary.requirements} have something to fix`
              : undefined
          }
        >
          <Problems
            findings={ranked}
            evidenced={summary.evidenced}
            requirements={summary.requirements}
          />
        </Section>
      </Reveal>

      {/* 4 — WHAT TO CHANGE FIRST, AND WHAT EACH IS WORTH */}
      {plan.length ? (
        <Reveal>
          <Section
            title="What to change first"
            aside="Ordered by value per minute"
          >
            <ImpactPlan
              findings={plan}
              score={analysis.score}
              ceiling={summary.ceiling}
            />
          </Section>
        </Reveal>
      ) : null}

      {/* 5 — WHERE TO GO */}
      <Reveal>
        <Section title="Next">
          <div className="overflow-hidden rounded-xl bg-surface">
            <NextRow
              first
              href={`/analysis/${analysis.id}/cv`}
              title="Rewrite your CV for this listing"
              detail={
                rewrittenLines
                  ? `${countOf(rewrittenLines, "line")} rewritten, each quoting the one it replaces.`
                  : "Review the wording against this listing."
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
              detail="What is observable about how they work, kept separate from what is inferred."
            />
          </div>
        </Section>
      </Reveal>

      {/*
        The arithmetic, folded away.

        It has to stay — a score nobody can audit is a score nobody should
        trust — but it is the appendix, and a section of its own put seven
        weighted figures in the reader's path on the way to the actions.
      */}
      <Reveal>
        <div className="mt-24">
          <details className="group overflow-hidden rounded-xl bg-surface">
            <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 transition-colors duration-[var(--dur-react)] hover:bg-raised sm:px-6">
              <span>
                <span className="block text-body text-ink-strong">
                  How this score is calculated
                </span>
                <span className="mt-1 block text-caption text-ink-muted">
                  All seven dimensions, their weights, and what produced each value.
                </span>
              </span>
              <ChevronRight
                className="size-4 shrink-0 text-ink-subtle transition-transform duration-[var(--dur-fast)] ease-[var(--ease-out)] group-open:rotate-90"
                aria-hidden
              />
            </summary>
            <div className="border-t border-line/50 bg-raised px-5 py-7 sm:px-6">
              <ScoreComposition dimensions={analysis.dimensions} score={analysis.score} />
              <div className="mt-8">
                <ScoreBreakdown dimensions={analysis.dimensions} />
              </div>
              <p className="mt-7 max-w-[58ch] text-caption leading-relaxed text-ink-subtle">
                This measures how well your CV evidences what this listing asks
                for. It is not a prediction of whether you will be interviewed or
                hired — no model here has access to this employer&rsquo;s
                process, their other applicants, or any hiring outcome.
              </p>
            </div>
          </details>
        </div>
      </Reveal>
    </div>
  );
}

/** A navigation row, in the manner of a Settings group. */
function NextRow({
  href,
  title,
  detail,
  first = false,
}: {
  href: string;
  title: string;
  detail: string;
  first?: boolean;
}) {
  return (
    <Link
      href={href}
      className={[
        "focus-ring flex items-center gap-4 px-5 py-4 sm:px-6",
        "transition-colors duration-[var(--dur-react)] ease-[var(--ease-out)]",
        "hover:bg-raised active:bg-sunken/50",
        first ? "" : "border-t border-line/60",
      ].join(" ")}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-body text-ink-strong">{title}</span>
        <span className="mt-1 block text-caption leading-relaxed text-ink-muted">
          {detail}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />
    </Link>
  );
}
