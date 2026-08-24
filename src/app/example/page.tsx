import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight, Info } from "lucide-react";
import { MarketingFooter } from "@/components/marketing/chrome";
import { MarketingNav } from "@/components/marketing/nav";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/analysis/answer";
import { VerdictPanels } from "@/components/analysis/verdict-panels";
import { StrengthsAndMap } from "@/components/analysis/strengths";
import { Problems } from "@/components/analysis/problems";
import { ImpactPlan } from "@/components/analysis/impact-plan";
import { ScoreComposition } from "@/components/analysis/score-composition";
import { ScoreBreakdown } from "@/components/analysis/score-breakdown";
import { QuestionBrowser } from "@/components/interview/question-browser";
import { Reveal } from "@/components/motion/reveal";
import { getExampleAnalysis } from "@/lib/demo/example";
import {
  buildFindings,
  byEffort,
  byImpact,
  deriveSignals,
  headlineFor,
  summarise,
} from "@/lib/analysis/findings";

export const metadata: Metadata = {
  title: "Example analysis",
  description:
    "A complete HireLens analysis — the score, the three biggest problems, the evidence behind each, and what to change first.",
};

/**
 * The public example.
 *
 * This page renders **the product's own components off the product's own
 * model**. It is not a mockup and it is not a second implementation: the same
 * `buildFindings`, the same `Answer`, the same `Problems`, the same
 * `ImpactPlan` a signed-in user gets.
 *
 * That is deliberate and it has already paid for itself twice. The page has
 * twice drifted into advertising an interface that no longer existed — first
 * when `ScoreDisplay` and `SkillMatchTable` were replaced, then again when the
 * seven-section report became this. Both times the cause was the same: the
 * example had its own copy of the layout.
 *
 * Built this way it cannot drift, because it breaks when the product changes.
 * A prospect sees exactly what they will get.
 */
export default async function ExamplePage() {
  const analysis = await getExampleAnalysis();
  const findings = buildFindings(analysis);
  const summary = summarise(analysis, findings);
  const ranked = byImpact(findings);
  const plan = byEffort(findings);
  const signals = deriveSignals(analysis, findings);
  const headline = headlineFor(ranked, summary);

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingNav />

      <main className="flex-1 pt-24">
        <div className="bg-raised">
          <div className="container flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 size-4 shrink-0 text-ink-muted" />
              <p className="max-w-2xl text-caption leading-relaxed text-ink-muted">
                A complete analysis for a fictional candidate, produced by the
                real scoring engine — not a mockup. Alex Morgan is invented;
                everything below is what the product actually outputs for that
                CV against that listing.
              </p>
            </div>
            <Button asChild size="sm">
              <Link href="/signup">
                Run yours
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>

        <div className="container py-16 sm:py-20">
          <div className="mx-auto w-full max-w-[1320px]">
            <p className="mb-8 text-caption text-ink-subtle">
              {analysis.job.company}
              <span className="text-ink-subtle"> — {analysis.job.title}</span>
            </p>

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
              actions={
                <Button asChild size="lg">
                  <Link href="/signup">
                    Run this on your CV
                    <ArrowRight />
                  </Link>
                </Button>
              }
            />

            <Reveal>
              <div className="mt-16">
                <StrengthsAndMap analysis={analysis} />
              </div>
            </Reveal>

            <Reveal>
              <Section
                title={
                  ranked.length >= 3
                    ? "Your three biggest problems"
                    : "What's costing you"
                }
                aside={
                  ranked.length
                    ? `${ranked.length} of ${summary.requirements} requirements`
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

            {plan.length ? (
              <Reveal>
                <Section title="What to change first" aside="Ordered by value per minute">
                  <ImpactPlan
                    findings={plan}
                    score={analysis.score}
                    ceiling={summary.ceiling}
                  />
                </Section>
              </Reveal>
            ) : null}

            <Reveal>
              <Section
                title="Interview questions"
                aside={`${analysis.interview.questions.length} drawn from the gaps`}
              >
                <QuestionBrowser
                  questions={analysis.interview.questions}
                  questionsToAsk={analysis.interview.questionsToAsk}
                />
              </Section>
            </Reveal>

            <Reveal>
              <div className="mt-24">
                <details className="group overflow-hidden rounded-xl bg-surface">
                  <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 transition-colors duration-[var(--dur-react)] hover:bg-raised sm:px-6">
                    <span>
                      <span className="block text-body text-ink-strong">
                        How this score is calculated
                      </span>
                      <span className="mt-1 block text-caption text-ink-muted">
                        All seven dimensions, their weights, and what produced each
                        value.
                      </span>
                    </span>
                    <ChevronRight
                      className="size-4 shrink-0 text-ink-subtle transition-transform duration-[var(--dur-fast)] ease-[var(--ease-out)] group-open:rotate-90"
                      aria-hidden
                    />
                  </summary>
                  <div className="border-t border-line/50 bg-raised px-5 py-7 sm:px-6">
                    <ScoreComposition
                      dimensions={analysis.dimensions}
                      score={analysis.score}
                    />
                    <div className="mt-8">
                      <ScoreBreakdown dimensions={analysis.dimensions} />
                    </div>
                  </div>
                </details>
              </div>
            </Reveal>

            <Reveal>
              <div className="mt-24 text-center">
                <h2 className="display text-h2 text-ink-strong">
                  This took about a minute.
                </h2>
                <p className="mx-auto mt-3 max-w-md text-lead leading-relaxed text-ink-muted">
                  Paste a listing and your CV, and get the same thing for the job
                  you actually want.
                </p>
                <div className="mt-8 flex justify-center">
                  <Button asChild size="lg">
                    <Link href="/signup">
                      Analyze a job
                      <ArrowRight />
                    </Link>
                  </Button>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
