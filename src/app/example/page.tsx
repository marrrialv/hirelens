import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { MarketingFooter } from "@/components/marketing/chrome";
import { MarketingNav } from "@/components/marketing/nav";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/analysis/answer";
import { AnalysisReport } from "@/components/analysis/report";
import { QuestionBrowser } from "@/components/interview/question-browser";
import { Reveal } from "@/components/motion/reveal";
import { getExampleAnalysis } from "@/lib/demo/example";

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
 * `buildFindings`, the same `Problems`, the same `ImpactPlan` a signed-in user
 * gets.
 *
 * That is deliberate and it has already paid for itself twice — the page has
 * twice ended up advertising an interface that no longer existed. Both times
 * the cause was the same, and it survived the last fix: the example imported
 * the product's *components* but kept its own copy of the *layout*, so the
 * order of the sections, the headings above them and the framing around them
 * could drift freely while every individual block stayed current.
 *
 * `AnalysisReport` is now that layout, shared. This file contributes only what
 * is genuinely different for a signed-out visitor: the "this is fictional"
 * banner, a signup call to action in the beat-one slot, the interview questions
 * (which a visitor cannot reach any other way), and the closing pitch.
 */
export default async function ExamplePage() {
  const analysis = await getExampleAnalysis();

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingNav />

      <main id="main" className="flex-1 pt-24 sm:pt-28">
        {/* The disclaimer as a pill card inside the container, not a grey
            band across the page: a band was the one flat stripe left on a
            page whose ground now has colour. */}
        <div className="container">
          <div className="panel flex flex-wrap items-center justify-between gap-4 px-5 py-4">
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

        <div className="container py-12 sm:py-16">
          {/* On the field, not on a card — see the rule beside `.mesh`. */}
          <p className="mb-8 w-full text-caption text-ink-muted">
            {analysis.job.company}
            <span className="text-ink-muted"> — {analysis.job.title}</span>
          </p>

          <AnalysisReport
            analysis={analysis}
            actions={
              <Button asChild size="lg">
                <Link href="/signup">
                  Run this on your CV
                  <ArrowRight />
                </Link>
              </Button>
            }
          >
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
          </AnalysisReport>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
