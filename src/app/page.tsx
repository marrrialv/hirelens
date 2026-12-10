import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarketingFooter } from "@/components/marketing/chrome";
import { MarketingNav } from "@/components/marketing/nav";
import { HeroPlayful } from "@/components/marketing/hero-playful";
import { EmployerMarquee } from "@/components/marketing/employer-marquee";
import { FixLine, MockInterview, XRayLive } from "@/components/marketing/showcase";
import { CareerView } from "@/components/marketing/career-view";
import { SceneTruths } from "@/components/marketing/scene-truths";
import { Scene } from "@/components/motion/scene";
import { InAction } from "@/components/marketing/in-action";
import { PricingPlayful } from "@/components/marketing/pricing-playful";
import { Faq } from "@/components/marketing/faq";
import { Reveal, RevealLines } from "@/components/motion/reveal";
import { careerDemo, landingDemo } from "@/lib/demo/landing";

/**
 * The landing page.
 *
 * The hero says what HireLens is for, and three sentences told one at a time
 * as you scroll say why a CV goes unanswered. Everything under them shows the
 * product doing it, in the order a user meets it: the X-Ray reading a job against a
 * CV, a weak line rewritten, a mock interview, then what several jobs add up
 * to: Career DNA and the gap simulator. Each demonstration plays once, in
 * seconds, as it comes into view, and replays the engine's own output for the
 * sample CV (src/lib/demo/landing.ts) rather than figures written for the
 * page. Then the app on a laptop and a phone, the plans, questions, and one
 * last button.
 *
 * It carries no reviews and no user counts, because there are none to carry.
 */
export default async function LandingPage() {
  const [demo, career] = await Promise.all([landingDemo(), careerDemo()]);
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <MarketingNav />
      <main id="main" className="relative flex-1">
        <HeroPlayful ticker={<EmployerMarquee />} />

        {/* Three sentences, one per stretch of scroll, then the claim. */}
        <Scene length={2.6} className="band grain isolate">
          <SceneTruths />
        </Scene>

        <XRayLive demo={demo} />
        <FixLine demo={demo} />
        <MockInterview demo={demo} />
        <CareerView demo={career} />
        <InAction />
        <PricingPlayful />
        <Faq />
        <ClosingCta />
      </main>
      <MarketingFooter />
    </div>
  );
}

/* -------------------------------------------------------------- Closing --- */

function ClosingCta() {
  return (
    <section className="relative py-16 lg:py-24">
      <div className="container">
        <Reveal>
          <div className="grain relative isolate overflow-hidden rounded-[2rem] bg-surface/70 px-6 py-16 text-center shadow-float ring-1 ring-ink/[0.05] backdrop-blur-[20px] sm:py-24">
            <h2 className="display-xl text-[2.5rem] leading-[1.05] text-ink-strong sm:text-hero">
              <RevealLines lines={["Stop guessing."]} />
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-balance text-body leading-relaxed text-ink-muted sm:text-lead">
              See what your CV proves for the job you want, before you apply.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <span className="glow-ring">
                <Link
                  href="/signup"
                  className="focus-ring group inline-flex h-12 items-center gap-2 rounded-pill bg-dark px-6 text-body font-semibold text-ink-inverted"
                >
                  Analyze my CV — free
                  <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </span>
              <Button asChild size="lg" variant="outline">
                <Link href="/example">Explore an example</Link>
              </Button>
            </div>
            <p className="mt-6 text-caption text-ink-muted">One X-Ray free every month. No card required.</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
