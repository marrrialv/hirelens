import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { PRICING_PLANS } from "@/lib/pricing";
import { cn } from "@/lib/utils";

/**
 * The plans, on the landing page: one short card each.
 *
 * A first visit decides on the price and the one quantity that separates the
 * plans, so that is what each card carries, with what the plan gets you and
 * one button. The full table, with the billing switch and every feature,
 * stays on /pricing, and every figure here is read from `PRICING_PLANS` so
 * the two cannot disagree.
 */
export function PricingPlayful() {
  const pro = PRICING_PLANS.find((plan) => plan.featured) ?? PRICING_PLANS[PRICING_PLANS.length - 1];
  const monthsFree = Math.round(((pro.monthly - pro.yearlyMonthly) * 12) / pro.monthly);

  return (
    <section id="pricing" className="relative scroll-mt-20 py-14 sm:py-24">
      <div className="container">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow mb-3">Pricing</p>
            <h2 className="display-lg text-balance text-[2rem] leading-[1.08] tracking-[-0.025em] text-ink-strong sm:text-section">
              Start free. <span className="text-ink-subtle">Upgrade when the search picks up.</span>
            </h2>
          </div>
        </Reveal>

        <div className="mx-auto mt-8 grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-3 sm:mt-12 md:grid-cols-3 md:gap-4">
          {PRICING_PLANS.map((plan, i) => (
            <Reveal key={plan.id} delay={0.04 + i * 0.06} className="h-full">
              <article
                className={cn(
                  "glass glass-deep flex h-full flex-col rounded-2xl p-5 sm:p-6",
                  plan.featured && "ring-2 ring-accent/45",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-body font-semibold text-ink-strong">
                      {plan.name}
                      {plan.featured ? (
                        <span className="rounded-pill bg-accent-fill px-2 py-0.5 text-[0.6875rem] font-semibold text-on-accent">
                          Best value
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-1.5 flex items-baseline gap-1.5">
                      <span className="text-[1.375rem] font-semibold leading-none tracking-[-0.02em] text-accent">
                        {plan.highlight.value}
                      </span>
                      <span className="text-caption text-ink-muted">{plan.highlight.unit}</span>
                    </p>
                  </div>
                  <p className="shrink-0 text-right">
                    <span className="text-[1.75rem] font-semibold leading-none tracking-[-0.03em] text-ink-strong">
                      ${plan.monthly}
                    </span>
                    <span className="mt-1 block text-[0.75rem] text-ink-subtle">
                      {plan.monthly === 0 ? "no card needed" : "a month"}
                    </span>
                  </p>
                </div>
                <p className="mt-3 flex-1 text-caption leading-relaxed text-ink-muted">{plan.tagline}</p>
                <Link
                  href="/signup"
                  className={cn(
                    "focus-ring mt-5 inline-flex h-11 w-full items-center justify-center rounded-pill text-caption font-semibold transition-colors duration-150",
                    plan.featured
                      ? "bg-accent-fill text-on-accent hover:bg-accent-hover"
                      : "bg-surface text-ink-strong ring-1 ring-ink/[0.1] hover:bg-raised",
                  )}
                >
                  {plan.cta}
                </Link>
              </article>
            </Reveal>
          ))}
        </div>

        <p className="mt-6 text-center text-caption text-ink-subtle">
          Yearly billing gives {monthsFree} months free. Cancel any time.{" "}
          <Link href="/pricing" className="focus-ring group inline-flex items-center gap-1 rounded font-semibold text-accent">
            Compare every feature
            <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </p>
      </div>
    </section>
  );
}
