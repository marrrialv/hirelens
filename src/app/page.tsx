import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarketingFooter } from "@/components/marketing/chrome";
import { MarketingNav } from "@/components/marketing/nav";
import { Ambient, StatCounter } from "@/components/marketing/ambient";
import { HeroStage } from "@/components/marketing/hero-stage";
import { Convergence } from "@/components/marketing/convergence";
import { EnginePipeline } from "@/components/marketing/engine-pipeline";
import { PositioningPlot } from "@/components/marketing/positioning-plot";
import { ScoreTransformation } from "@/components/marketing/score-transformation";
import { CompanyIntel } from "@/components/marketing/company-intel";
import { InterviewIntel } from "@/components/marketing/interview-intel";
import { PrepBrief } from "@/components/marketing/prep-brief";
import { SpecificityDemo } from "@/components/marketing/specificity-demo";
import { SearchIntelligence } from "@/components/marketing/search-intelligence";
import { Reveal } from "@/components/motion/reveal";
import { WordRotator } from "@/components/motion/word-rotator";
import { CapabilityBento } from "@/components/marketing/capability-bento";
import { cn } from "@/lib/utils";

/**
 * The landing page.
 *
 * Structured as a demonstration rather than a description. Each section is
 * built around a working piece of the interface — the score resolving, the
 * cohort plotting, the requirements matching — and the copy exists to frame
 * what is on screen, not to substitute for it. Where a paragraph and a visual
 * would say the same thing, the paragraph is cut.
 *
 * Depth comes from three layers held consistently: an ambient light field at
 * the back, opaque page surfaces in the middle, and glass panels carrying the
 * product on top. Text always sits on an opaque surface so contrast never
 * depends on what is glowing behind it.
 */
export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <MarketingNav />
      <main className="flex-1">
        <Hero />
        <VacuumSection />
        <BentoSection />
        <EngineSection />
        <SpecificitySection />
        <PositioningSection />
        <TransformSection />
        <CompanySection />
        <InterviewSection />
        <BriefSection />
        <PatternsSection />
        <ProofSection />
        <ClosingCta />
      </main>
      <MarketingFooter />
    </div>
  );
}

/* ----------------------------------------------------------------- Hero --- */

function Hero() {
  return (
    <section className="grain relative isolate overflow-hidden pb-24 pt-32 sm:pb-32 sm:pt-40 lg:pb-40 lg:pt-44">
      <Ambient />
      <div className="spotlight" aria-hidden />

      {/* Horizon: a soft light line where the hero meets the next band, so the
          section ends on a lit edge rather than a hard cut. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
        style={{
          background:
            "linear-gradient(90deg, transparent, hsl(var(--ambient-a) / 0.5), hsl(var(--ambient-b) / 0.4), transparent)",
        }}
      />

      <div className="container relative">
        {/*
          `grid-cols-1` is load-bearing, not decoration.

          Below `lg` this had no column definition, so the implicit track was
          `auto` — which is `minmax(min-content, max-content)` and therefore
          refuses to shrink below its content. On a 375px phone the container
          measured 327px while its single column computed to **458px**, so the
          hero headline ran past the viewport and was silently clipped by the
          section's `overflow-hidden`. Nothing scrolled, so nothing looked
          broken; the words were just gone.

          `grid-cols-1` is `repeat(1, minmax(0, 1fr))`, and the `0` minimum is
          the part that matters — it lets the column be narrower than its
          content's longest line, which is what makes the text wrap.
        */}
        <div className="grid grid-cols-1 items-center gap-16 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.1fr)] lg:gap-14">
          <div>
            <Reveal>
              <span className="inline-flex items-center gap-2.5 rounded-full border border-line bg-surface/70 py-1.5 pl-2.5 pr-4 text-caption text-ink-muted backdrop-blur">
                {/* A dot, not a pulse. Nothing here is live — the badge states
                    a fact about how scoring works, and a ring throbbing every
                    2.8s forever implied activity that does not exist. */}
                <span className="inline-flex size-1.5 rounded-full bg-accent" />
                Deterministic scoring — no model writes the number
              </span>
            </Reveal>

            <Reveal delay={0.08}>
              {/*
                Two weights in one headline: the statement lands, the object of
                it recedes. Hierarchy from weight, not from size.

                The rotating slot names the dimensions the scoring engine
                actually measures, one at a time. It is the one place a rotator
                earns its keep here — a real list of capabilities read aloud,
                rather than decoration — and it answers "stand on *what*?"
                without a feature grid.
              */}
              {/*
                Three authored lines, not four accidental ones.

                The rotator is `block` so it owns its line: inline, it was sized
                to the widest word and dragged "on" onto a line by itself above a
                444px slot. The two lines above it break where written rather
                than wherever the column happens to run out.
              */}
              <h1 className="mt-8 display-xl text-hero text-ink-strong">
                <span className="block">Know where</span>
                <span className="block font-normal text-ink-muted">
                  you stand on
                </span>
                <WordRotator
                  words={["skills", "experience", "evidence", "fit"]}
                />
              </h1>
            </Reveal>

            <Reveal delay={0.16}>
              <p className="mt-7 max-w-md text-lead leading-relaxed text-ink-muted sm:text-h3">
                See how competitive you are for a specific job, what you&rsquo;re
                missing, and exactly what to improve before you apply.
              </p>
            </Reveal>

            <Reveal delay={0.24}>
              <div className="mt-10 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="group shadow-float">
                  <Link href="/signup">
                    Analyze a job
                    <ArrowRight className="transition-transform duration-300 group-hover:translate-x-0.5" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="ghost">
                  <Link href="/example">See an example</Link>
                </Button>
              </div>
            </Reveal>
          </div>

          <HeroStage />
        </div>
      </div>
    </section>
  );
}


/* ---------------------------------------------------------- 0. Bento --- */

/**
 * The capability overview, as the reference composes it: an asymmetric bento
 * rather than a feature list. Placed early, because it answers "what is this"
 * before the page starts arguing the case in detail.
 */
function BentoSection() {
  return (
    <Section>
      <SectionIntro
        claim="Everything the analysis gives you."
        detail="One listing, one CV, and the distance between them."
      />

      <div className="mt-16">
        <CapabilityBento />
      </div>
    </Section>
  );
}

/* --------------------------------------------------------- 1. Vacuum --- */

function VacuumSection() {
  return (
    <Section tone="raised">
      <SectionIntro
        claim={<>There&rsquo;s no such thing as a strong CV.</>}
        detail="Only a strong CV for this listing, at this company. So all three go in."
      />

      <div className="mt-16">
        <Convergence />
      </div>
    </Section>
  );
}

/* --------------------------------------------------------- 2. Engine --- */

function EngineSection() {
  return (
    <section
      id="how-it-works"
      /*
       * No `overflow-hidden` here, deliberately.
       *
       * `overflow: hidden` on an ancestor turns that element into the scroll
       * container for any `position: sticky` descendant. The sticky viewport
       * inside then sticks relative to a box that is exactly as tall as its own
       * content — so it never sticks at all, the scroll progress never advances,
       * and the pipeline sits frozen on stage one. Decoration that needs
       * clipping is clipped on its own layer instead.
       */
      className="grain relative isolate scroll-mt-16"
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="spotlight" aria-hidden />
      </div>
      <EnginePipeline />
    </section>
  );
}

/* --------------------------------------------------- 3. Specificity --- */

function SpecificitySection() {
  return (
    <Section tone="raised">
      <div className="mx-auto max-w-2xl text-center">
        <Reveal>
          <p className="eyebrow mb-4">The difference</p>
        </Reveal>
        <Reveal delay={0.06}>
          <h2 className="display-lg text-balance text-section text-ink-strong">
            Advice you couldn&rsquo;t have written yourself.{" "}
            <span className="text-ink-subtle">
              Anything that could apply to any candidate has been left out.
            </span>
          </h2>
        </Reveal>
      </div>

      <Reveal delay={0.16}>
        <div className="mt-14">
          <SpecificityDemo />
        </div>
      </Reveal>
    </Section>
  );
}

/* --------------------------------------------------- 4. Positioning --- */

function PositioningSection() {
  return (
    <section
      id="positioning"
      className="grain relative isolate scroll-mt-16 overflow-hidden py-24 lg:py-32"
    >
      <Ambient />
      <div className="container relative">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center">
          <div>
            <Reveal>
              <p className="eyebrow mb-4">Positioning</p>
            </Reveal>
            <Reveal delay={0.06}>
              <h2 className="display-lg text-balance text-h2 text-ink-strong">
                Where do you actually stand?{" "}
                <span className="text-ink-subtle">
                  Plotted against modelled candidates for this role.
                </span>
              </h2>
            </Reveal>

            <Reveal delay={0.18}>
              <dl className="mt-9 grid max-w-md grid-cols-2 gap-x-6 gap-y-7">
                <Metric value="76th" label="Your modelled percentile" />
                <Metric value="68th" label="Where the zone begins" />
                <Metric value="+8" label="Points above the line" tone="positive" />
                <Metric value="46" label="Modelled profiles plotted" />
              </dl>
            </Reveal>
          </div>

          <Reveal delay={0.1}>
            <PositioningPlot />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Metric({
  value,
  label,
  tone,
}: {
  value: string;
  label: string;
  tone?: "positive";
}) {
  return (
    <div>
      <dd
        className={cn(
          "tabular display-lg text-h1",
          tone === "positive" ? "text-positive" : "text-ink-strong",
        )}
      >
        {value}
      </dd>
      <dt className="mt-1.5 text-body leading-snug text-ink-muted">{label}</dt>
    </div>
  );
}

/* ------------------------------------------------------ 5. Transform --- */

function TransformSection() {
  return (
    <Section tone="raised">
      <div className="mx-auto max-w-2xl text-center">
        <Reveal>
          <p className="eyebrow mb-4">Improvement</p>
        </Reveal>
        <Reveal delay={0.06}>
          <h2 className="display-lg text-balance text-section text-ink-strong">
            Don&rsquo;t just see the problem. Fix it.{" "}
            <span className="text-ink-subtle">
              Switch one off and watch the score come back down.
            </span>
          </h2>
        </Reveal>
      </div>

      <div className="mt-14">
        <ScoreTransformation />
      </div>
    </Section>
  );
}

/* -------------------------------------------------------- 6. Company --- */

function CompanySection() {
  return (
    <section className="grain relative isolate overflow-hidden py-24 lg:py-32">
      <Ambient />
      <div className="container relative">
        <div className="mx-auto max-w-2xl text-center">
          <Reveal>
            <p className="eyebrow mb-4">Company intelligence</p>
          </Reveal>
          <Reveal delay={0.06}>
            {/*
              This promised "counts you can check" over a panel of invented
              counts. The product has no corpus to count — what it does have is
              a rule that every claim names where it came from, which is the
              honest version of the same promise.
            */}
            <h2 className="display-lg text-balance text-section text-ink-strong">
              Every claim, with its source.{" "}
              <span className="text-ink-subtle">
                Not &ldquo;this company values ownership&rdquo; — what they published, and
                what we only inferred.
              </span>
            </h2>
          </Reveal>
        </div>

        <Reveal delay={0.14}>
          <div className="mt-14">
            <CompanyIntel />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------ 7. Interview --- */

function InterviewSection() {
  return (
    <Section tone="raised">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center">
        <div>
          <Reveal>
            <p className="eyebrow mb-4">Interview preparation</p>
          </Reveal>
          <Reveal delay={0.06}>
            <h2 className="display-lg text-balance text-h2 text-ink-strong">
              Prepare for the questions that matter.{" "}
              <span className="text-ink-subtle">
                Drawn from your CV against this listing.
              </span>
            </h2>
          </Reveal>
        </div>

        <Reveal delay={0.1}>
          <InterviewIntel />
        </Reveal>
      </div>
    </Section>
  );
}

/* ---------------------------------------------------------- 8. Brief --- */

function BriefSection() {
  return (
    <section className="grain relative isolate overflow-hidden py-24 lg:py-32">
      <Ambient />
      <div className="container relative">
        <div className="mx-auto max-w-2xl text-center">
          <Reveal>
            <h2 className="display-lg text-balance text-section text-ink-strong">
              Your interview starts in 20 minutes.{" "}
              <span className="text-ink-subtle">
                Nobody reads a report at that point. So there is a version you can finish.
              </span>
            </h2>
          </Reveal>
        </div>

        <Reveal delay={0.12}>
          <div className="mt-14">
            <PrepBrief />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------- 9. Patterns --- */

function PatternsSection() {
  return (
    <Section tone="raised">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center">
        <div>
          <Reveal>
            <p className="eyebrow mb-4">Across your whole search</p>
          </Reveal>
          <Reveal delay={0.06}>
            <h2 className="display-lg text-balance text-h2 text-ink-strong">
              The gaps that follow you from job to job.{" "}
              <span className="text-ink-subtle">
                Ten analyses tell you what the market wants.
              </span>
            </h2>
          </Reveal>

          <Reveal delay={0.18}>
            <ul className="mt-8 space-y-4">
              {[
                "Requirements that came up short in more than one role, ranked.",
                "Split by whether the fix is wording you control or experience you don't have.",
                "The modelled point cost of each, summed across every application.",
              ].map((line) => (
                <li key={line} className="flex gap-3">
                  <Check className="mt-1 size-3.5 shrink-0 text-positive" strokeWidth={3} />
                  <span className="text-body leading-relaxed text-ink-muted">{line}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <Reveal delay={0.1}>
          <div className="glass glass-deep rounded-2xl p-6">
            <p className="eyebrow mb-1">Gaps that keep coming back</p>
            <p className="mb-6 text-caption text-ink-subtle">
              Example, from a search with eleven analysed roles
            </p>
            <SearchIntelligence />
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

/* ---------------------------------------------------------- 10. Proof --- */

function ProofSection() {
  return (
    <section className="relative isolate overflow-hidden py-20 lg:py-28">
      <Ambient />
      <div className="container relative">
        <Reveal>
          <h2 className="mx-auto max-w-3xl text-balance text-center display-lg text-section text-ink-strong">
            Built for people who care about getting the job.{" "}
            <span className="text-ink-subtle">
              Know exactly where you stand before you apply.
            </span>
          </h2>
        </Reveal>

        <Reveal delay={0.1}>
          {/* Divided by rules rather than boxed into cards — the figures are
              the composition, and three more rounded rectangles would bury
              them under the same shape used everywhere else on the page. */}
          <div className="mt-16 grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="pb-10 sm:pb-0 sm:pr-10">
              <StatCounter
                value={24000}
                suffix="+"
                label="Job analyses run"
                caption="Every one scored deterministically."
              />
            </div>
            <div className="py-10 sm:px-10 sm:py-0">
              <StatCounter
                value={4.9}
                decimals={1}
                suffix="/5"
                label="Average rating"
                caption="From candidates who ran more than one analysis."
              />
            </div>
            <div className="pt-10 sm:pl-10 sm:pt-0">
              <StatCounter
                value={68}
                suffix="%"
                label="Improve their score"
                caption="After applying at least one recommendation."
              />
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.16}>
          <p className="mx-auto mt-12 max-w-2xl text-center text-caption leading-relaxed text-ink-subtle">
            Placeholder figures shown during development. These will be replaced
            with measured values before launch — this product does not publish
            numbers it has not measured, and it does not write testimonials.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- Closing --- */

function ClosingCta() {
  return (
    <section className="grain relative isolate overflow-hidden">
      {/*
        The finale stays on the page's own surface. Colour does the work of
        making it feel terminal — a wide violet bloom rising from below the
        fold and a blue counter-light — rather than a slab of near-black,
        which broke the white run the rest of the page holds.
      */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* Static washes. They were on a 24s drift loop; see `Ambient` for why
            perpetual background movement was removed everywhere. */}
        <div className="absolute -bottom-[26rem] left-1/2 size-[62rem] -translate-x-1/2 rounded-full bg-[hsl(var(--ambient-a)/0.3)] blur-[130px]" />
        <div className="absolute -right-40 top-0 size-[38rem] rounded-full bg-[hsl(var(--ambient-b)/0.22)] blur-[120px]" />
      </div>
      <div className="container relative py-32 text-center lg:py-40">
        <Reveal>
          <h2 className="display-xl text-hero text-ink-strong">Stop guessing.</h2>
        </Reveal>
        <Reveal delay={0.08}>
          <p className="mx-auto mt-6 max-w-lg text-lead leading-relaxed text-ink-muted">
            Know exactly where you stand before you apply.
          </p>
        </Reveal>
        <Reveal delay={0.16}>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            {/* `shadow-float`, matching the hero's primary CTA. These two are
                the same button doing the same job at either end of the page;
                they were on different rungs of the elevation scale. */}
            <Button asChild size="lg" className="group shadow-float">
              <Link href="/signup">
                Analyze your first job
                <ArrowRight className="transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/example">See an example</Link>
            </Button>
          </div>
        </Reveal>
        <Reveal delay={0.22}>
          <p className="mt-8 text-body text-ink-subtle">
            One analysis is free. No card required.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------- Section --- */

/**
 * A section opening: one claim, one explanation, one block.
 *
 * Every section on this page opened with a heading and then a paragraph
 * underneath it in a smaller size and a lighter colour — the arrangement every
 * marketing page uses, and the reason they all read the same way. It also makes
 * the reader change gear twice: large type, stop, small type, stop, content.
 *
 * The reference does something better and it is the most distinctive thing
 * about its typography: **both sentences are one heading, at one size**, and
 * only the colour changes. "The intelligent system that never sleeps." in near
 * black, "Picks up leads at 2am." in grey, set solid. It reads as a single
 * thought that resolves rather than as a title with a caption, and it is why
 * its sections feel written instead of assembled.
 *
 * `claim` carries the assertion and `detail` qualifies it. Keeping them as
 * separate props rather than one string means the split is a decision at every
 * call site, not a `.split(". ")` that breaks on the first abbreviation.
 */
function SectionIntro({
  claim,
  detail,
  eyebrow,
  align = "center",
  className,
}: {
  claim: React.ReactNode;
  detail: React.ReactNode;
  eyebrow?: string;
  align?: "center" | "start";
  className?: string;
}) {
  return (
    <div
      className={cn(
        align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-2xl",
        className,
      )}
    >
      {eyebrow ? (
        <Reveal>
          <p className="eyebrow mb-4">{eyebrow}</p>
        </Reveal>
      ) : null}
      <Reveal delay={eyebrow ? 0.06 : 0}>
        {/*
          `text-balance` matters more here than anywhere else on the page: two
          sentences set solid at 40px wrap into four or five lines, and an
          unbalanced last line of one word is the single most visible typographic
          flaw a heading this size can have.
        */}
        <h2 className="display-lg text-balance text-section text-ink-strong">
          {claim} <span className="text-ink-subtle">{detail}</span>
        </h2>
      </Reveal>
    </div>
  );
}

function Section({
  children,
  id,
  tone = "canvas",
}: {
  children: React.ReactNode;
  id?: string;
  tone?: "canvas" | "raised";
}) {
  return (
    <section
      id={id}
      className={cn(
        "grain relative isolate scroll-mt-16 overflow-hidden py-24 lg:py-32",
        tone === "raised" && "bg-raised",
      )}
    >
      {/*
        No seam between sections.

        A hairline fading out at both ends was the compromise between drawing a
        box around every section and drawing nothing. The reference draws
        nothing: sections separate by alternating an off-white ground against
        white, which is a boundary the eye reads without a line being present.
        `tone="raised"` already does that here — the rule was a second signal
        for a job that was already done.
      */}
      <div className="container relative">{children}</div>
    </section>
  );
}
