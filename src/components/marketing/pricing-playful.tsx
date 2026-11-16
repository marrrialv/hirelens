import * as React from "react";
import { Reveal } from "@/components/motion/reveal";
import { PricingTable } from "./pricing-table";
import { PRICING_PLANS } from "@/lib/pricing";

/**
 * The plans, on the landing page.
 *
 * The same `PricingTable` the pricing page renders, under the landing
 * page's heading, so the two cannot drift apart — and so a reader who saw
 * the price here sees the identical composition on the page they click
 * through to.
 */
export function PricingPlayful() {
  const plus = PRICING_PLANS.find((plan) => plan.id === "plus");

  return (
    <section id="pricing" className="relative scroll-mt-16 py-24 lg:py-32">
      <div className="container">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow mb-4 text-accent">Pricing</p>
            <h2 className="display-lg text-balance text-section text-ink-strong">
              Simple pricing that scales with{" "}
              <span className="rounded-lg px-2 outline-dashed outline-1 outline-offset-2 outline-accent/60">you</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-body leading-relaxed text-ink-muted">
              Start free. Upgrade when the search picks up. Cancel any time.
            </p>
            {plus ? (
              <p className="mx-auto mt-5 w-fit rounded-xl bg-surface px-4 py-2 text-caption text-ink-muted shadow-card ring-1 ring-ink/[0.05]">
                <span className="font-semibold text-ink-strong">From ${plus.monthly} a month.</span> The line behind every point, on every listing. No ads, no data sold.
              </p>
            ) : null}
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="mt-10">
            <PricingTable />
          </div>
        </Reveal>

        <Reveal delay={0.16}>
          <p className="mt-6 text-center text-caption text-ink-subtle">
            Cancel any time. Everything you have analysed stays yours on every plan, and deleting your account deletes all of it.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
