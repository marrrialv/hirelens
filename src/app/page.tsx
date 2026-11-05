import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarketingFooter } from "@/components/marketing/chrome";
import { MarketingNav } from "@/components/marketing/nav";
import { HeroPlayful } from "@/components/marketing/hero-playful";
import { EmployerMarquee } from "@/components/marketing/employer-marquee";
import { Bento } from "@/components/marketing/bento";
import { SceneScore } from "@/components/marketing/scene-score";
import { SceneTruths } from "@/components/marketing/scene-truths";
import { SceneCandidates } from "@/components/marketing/scene-candidates";
import { SceneFix } from "@/components/marketing/scene-fix";
import { CvMarked } from "@/components/marketing/cv-marked";
import { Library } from "@/components/marketing/library";
import { Characters } from "@/components/marketing/characters";
import { Rules } from "@/components/marketing/rules";
import { InAction } from "@/components/marketing/in-action";
import { Floor } from "@/components/marketing/floor";
import { SameQuestion } from "@/components/marketing/same-question";
import { TrustStrip } from "@/components/marketing/trust-strip";
import { PricingPlayful } from "@/components/marketing/pricing-playful";
import { Faq } from "@/components/marketing/faq";
import { Scene } from "@/components/motion/scene";
import { Reveal, RevealLines } from "@/components/motion/reveal";

/**
 * The landing page.
 *
 * ## The structure, and where it comes from
 *
 * Two product pages set the register, and this page takes a section from
 * each in turn. From the first: a hero on a mesh of colour with tiles
 * hanging around a headline that arrives word by word, a bento of pastel
 * cards in a white shell, three phones, a segmented pricing switch with the
 * deciding quantity in an inset, an FAQ that drifts as rows of cards, a
 * closing panel. From the second: scenes pinned to the scroll, a library
 * rail of track records, a character picker, plain language going in and
 * a document coming out, the whole floor on one screen, a chatbot and the
 * engine asked the same question, and the stack that runs under it. The
 * ground is one fixed mesh behind the whole document, so every white card
 * on the page sits on colour.
 *
 * ## What it will not do
 *
 * It carries no reviews and no user counts, because there are none to
 * carry, and the tiles and ticker say in their own captions that the marks
 * on them are destinations, not customers. Credibility comes from four real
 * analyses, one of them opened up line by line, figures that can be counted
 * in this repository, and screenshots of the shipping product.
 */
export default function LandingPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <MarketingNav />
      <main id="main" className="relative flex-1">
        <HeroPlayful ticker={<EmployerMarquee />} />

        {/* What you get, as five fragments of the interface. */}
        <Bento />

        {/* 1. The score, built from evidence as you scroll. */}
        <Scene id="how-it-works" length={3.2} className="grain isolate">
          <SceneScore />
        </Scene>

        {/* 2. Three sentences, then the claim. */}
        <Scene length={2.6} className="band grain isolate">
          <SceneTruths />
        </Scene>

        {/* 3. Same skills, thirty-two points apart. */}
        <Scene length={2.8} className="grain isolate">
          <SceneCandidates />
        </Scene>

        {/* 4. The fixes, applied by scrolling; then the toggles are yours. */}
        <Scene id="improve" length={2.8} className="band grain isolate">
          <SceneFix />
        </Scene>

        {/* Four real analyses as a rail; five people; the listing as a document. */}
        {/* The claim the page has been making since the hero, shown on a
            real document rather than asserted. */}
        <CvMarked />
        <Library />
        <Characters />
        <Rules />

        {/* The product in a hand, then the product on a desk. */}
        <InAction />
        <Floor />

        {/* The same question to a chatbot and to the engine; the engine. */}
        <SameQuestion />

        {/* Figures that can be counted, the stack, the refusals. */}
        <TrustStrip />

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
          {/* A panel on the mesh, the way the reference page ends: a glass
              card with one line, one sentence and the lit button. */}
          <div className="grain relative isolate overflow-hidden rounded-[2rem] bg-surface/70 px-6 py-20 text-center shadow-float ring-1 ring-ink/[0.05] backdrop-blur-[20px] sm:py-24 lg:py-28">
            <h2 className="display-xl text-hero text-ink-strong">
              <RevealLines lines={["Stop guessing."]} />
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-lead leading-relaxed text-ink-muted">
              You bring the application. HireLens brings the arithmetic.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              <span className="glow-ring">
                <Link
                  href="/signup"
                  className="focus-ring group inline-flex h-12 items-center gap-2 rounded-pill bg-dark px-6 text-body font-semibold text-ink-inverted"
                >
                  Analyze your first job
                  <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </span>
              <Button asChild size="lg" variant="outline">
                <Link href="/example">See an example</Link>
              </Button>
            </div>
            <p className="mt-6 text-caption text-ink-muted">One analysis free every month. No card required.</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
