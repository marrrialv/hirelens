import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Info, ListChecks } from "lucide-react";
import { MarketingFooter } from "@/components/marketing/chrome";
import { MarketingNav } from "@/components/marketing/nav";
import { AnalysisToolbar } from "@/components/analysis/analysis-toolbar";
import { AnalysisWorkspace } from "@/components/analysis-workspace/workspace";
import { QuestionBrowser } from "@/components/interview/question-browser";
import { AppCard } from "@/components/ui/app-card";
import { AppMotion } from "@/components/motion/app-motion";
import { AppPaletteScope } from "@/components/shell/app-palette-scope";
import { buildWorkspace } from "@/lib/analysis/workspace-data";
import { logoFor } from "@/lib/company-logo";
import { getExampleAnalysis } from "@/lib/demo/example";
import { DEMO_CV } from "@/lib/demo/fixtures";

export const metadata: Metadata = {
  title: "Example Application X-Ray",
  description:
    "A complete Application X-Ray: evidence coverage, the priorities to fix first, every requirement read against the CV, and the line-by-line rewrites.",
};

/**
 * The public example: the app's own analysis screen, for a fictional
 * candidate.
 *
 * It renders the same `AnalysisToolbar` and `AnalysisWorkspace` a signed-in
 * user gets, fed by the same builder (src/lib/analysis/workspace-data.ts)
 * from the same engine output. The page has drifted from the product before,
 * each time because it kept its own copy of a layout; now it has none.
 *
 * What differs for a visitor: the banner saying the candidate is invented,
 * the interview questions (the interview view needs an account, so they sit
 * at the foot of the page), and account-only actions leading to sign-up.
 * The editor still works: a visitor can accept, edit and dismiss the changes
 * and preview the CV; keeping it is what signing up is for.
 */
export default async function ExamplePage() {
  const analysis = await getExampleAnalysis();
  const { data, lens } = buildWorkspace({
    analysis,
    cvText: DEMO_CV,
    source: { id: "example-cv", name: "Alex’s CV", text: DEMO_CV, main: true, changedSinceCheck: false },
    canRewrite: true,
    stage: null,
    example: true,
  });

  return (
    <AppMotion>
      <AppPaletteScope className="flex min-h-screen flex-col">
        <MarketingNav />

        <main id="main" className="flex-1 pb-24 pt-[4.5rem] sm:pt-[4.875rem]">
          <AnalysisToolbar
            id={analysis.id}
            company={analysis.job.company}
            role={analysis.job.title}
            logo={logoFor(analysis.job.company)}
            backHref="/"
            backLabel="Back to the home page"
            example
          />

          {/* The bar above sits under the site's own, so jumps to a section
              stop lower than they do in the app. */}
          <div className="mx-auto w-full max-w-[1180px] px-4 pt-5 sm:px-6 sm:pt-6 lg:px-8 [&_section]:scroll-mt-40">
            <div className="app-card mb-6 flex flex-wrap items-center justify-between gap-4 px-5 py-4">
              <p className="flex max-w-3xl items-start gap-2.5 text-caption leading-relaxed text-ink-muted">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  An example Application X-Ray. Alex Morgan is invented; everything below is what HireLens
                  produces for that CV against a sample Stripe listing. Try the changes: accept, edit or
                  dismiss them, then preview the CV.
                </span>
              </p>
              <Link
                href="/signup"
                className="app-gradient focus-ring pressable inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-caption font-semibold text-on-accent"
              >
                Run yours
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>

            <AnalysisWorkspace data={data} lens={lens} />

            <section id="interview" className="mt-14">
              <AppCard icon={ListChecks} title="Likely interview questions" note={`${analysis.interview.questions.length} for this role`}>
                <QuestionBrowser
                  questions={analysis.interview.questions}
                  questionsToAsk={analysis.interview.questionsToAsk}
                />
              </AppCard>
            </section>

            <div className="app-card mt-14 px-6 py-12 text-center sm:py-16">
              <h2 className="text-balance text-[1.75rem] font-bold tracking-[-0.025em] text-ink-strong sm:text-[2.25rem]">
                Now run it on your CV.
              </h2>
              <p className="mx-auto mt-3 max-w-md text-balance text-body leading-relaxed text-ink-muted">
                Paste a listing you want and your CV, and get this for that job.
              </p>
              <Link
                href="/signup"
                className="app-gradient focus-ring pressable mt-7 inline-flex h-12 items-center gap-2 rounded-xl px-6 text-body font-semibold text-on-accent"
              >
                Analyze my CV — free
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </main>

        <MarketingFooter />
      </AppPaletteScope>
    </AppMotion>
  );
}
