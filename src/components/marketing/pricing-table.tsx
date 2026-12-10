"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useSpring, useTransform } from "motion/react";
import { Check } from "lucide-react";
import { useReducedMotionSafe } from "@/components/motion/scene";
import { PRICING_PLANS } from "@/lib/pricing";
import { cn } from "@/lib/utils";

/**
 * The three plans, composed the way the reference composes them.
 *
 * One grid, two rows. The first row is the cards: name, one line, the price
 * with "billed monthly, cancel anytime" under it, the deciding quantity in
 * its own inset, and the call to action — every one on the same line,
 * whatever the lists below are doing. The second row is the feature panels:
 * a lighter surface each, "Free includes:" then "Everything in Free, plus:",
 * because that is what you read *after* deciding.
 *
 * The featured column carries a tinted rim, a "Best value" pill and the
 * filled button; the other two are outlined. The billing switch is a
 * segmented pill whose thumb slides on a spring, and the prices spring from
 * one figure to the next rather than swapping. "3 months free" is computed
 * from the two prices, not typed.
 *
 * Between the two rows, a note that nobody is charged yet: the prices are
 * real, the checkout is not built, and the plans are turned on by hand
 * (settings/plan-actions.ts). It goes when payments arrive.
 *
 * Every number is read from `PRICING_PLANS`, the same module the settings
 * screen and the checkout copy use, so this table cannot disagree with them.
 */
const CARD_ORDER = ["order-1 md:order-none", "order-3 md:order-none", "order-5 md:order-none"];
const FEATURE_ORDER = ["order-2 md:order-none", "order-4 md:order-none", "order-6 md:order-none"];

export function PricingTable({ ctaHref = "/signup" }: { ctaHref?: string }) {
  const reduced = useReducedMotionSafe();
  const [yearly, setYearly] = React.useState(false);
  const pro = PRICING_PLANS.find((plan) => plan.featured) ?? PRICING_PLANS[PRICING_PLANS.length - 1];
  const monthsFree = Math.round(((pro.monthly - pro.yearlyMonthly) * 12) / pro.monthly);

  return (
    <div>
      {/* The billing switch. */}
      <div className="flex justify-center">
        <div role="radiogroup" aria-label="Billing period" className="relative flex rounded-pill bg-surface/80 p-1 shadow-card ring-1 ring-ink/[0.06] backdrop-blur">
          {(["Monthly", "Yearly"] as const).map((label) => {
            const active = (label === "Yearly") === yearly;
            return (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setYearly(label === "Yearly")}
                className={cn(
                  "focus-ring relative z-10 whitespace-nowrap rounded-pill px-5 py-2.5 text-body font-medium transition-colors duration-[var(--dur-fast)]",
                  active ? "text-on-accent" : "text-ink-muted hover:text-ink",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId={reduced ? undefined : "billing-thumb"}
                    transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
                    className="absolute inset-0 -z-10 rounded-pill bg-accent-fill"
                  />
                ) : null}
                {label}
                {label === "Yearly" ? (
                  <span className={cn("ml-2 text-caption font-semibold", active ? "text-on-accent/80" : "text-accent")}>
                    {monthsFree} months free
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/*
        Cards and their feature panels are two rows of one grid, not two
        halves of one card. That is what keeps every call to action on the
        same line.
      */}
      <div className="mt-10 grid grid-cols-1 gap-x-4 gap-y-4 md:grid-cols-3 md:gap-x-5">
        {PRICING_PLANS.map((plan, index) => {
          const price = yearly ? plan.yearlyMonthly : plan.monthly;
          return (
            <article
              key={plan.id}
              className={cn(
                "panel flex flex-col p-6 sm:p-7",
                /* In one column each card is followed by its own list; the
                   two-row grid only exists from md up. */
                CARD_ORDER[index],
                plan.featured && "bg-[linear-gradient(180deg,hsl(var(--tint-sky))_0%,hsl(var(--surface))_60%)] ring-accent/30",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="display text-h3 text-ink-strong">{plan.name}</p>
                {plan.featured ? (
                  <span className="rounded-pill bg-accent-fill px-2.5 py-1 text-meta font-semibold text-on-accent">Best value</span>
                ) : null}
              </div>
              <p className="mt-2 min-h-[3.25rem] max-w-[30ch] text-caption leading-relaxed text-ink-muted">{plan.tagline}</p>

              <p className="mt-6 flex items-baseline gap-2">
                <span className="tabular display text-figure-sm leading-none text-ink-strong">
                  $<Price value={price} reduced={reduced} />
                </span>
                <span className="text-body text-ink-subtle">per month</span>
              </p>
              <p className="mt-2 text-caption text-ink-subtle">
                {price === 0 ? "no card required, ever" : yearly ? `$${plan.yearlyMonthly * 12} billed yearly, cancel anytime` : "billed monthly, cancel anytime"}
              </p>

              {/* The deciding quantity, in its own inset. */}
              <div className={cn("mt-6 rounded-2xl px-4 py-3.5", plan.featured ? "bg-surface/80 ring-1 ring-accent/15" : "bg-raised")}>
                <p className="flex items-baseline gap-1.5">
                  <span className="tabular text-h3 leading-none text-ink-strong">{plan.highlight.value}</span>
                  <span className="text-caption text-ink-muted">{plan.highlight.unit}</span>
                </p>
                <p className="mt-1 text-caption text-ink-subtle">{plan.highlight.note}</p>
              </div>

              <Link
                href={ctaHref}
                className={cn(
                  "focus-ring mt-6 inline-flex h-12 w-full items-center justify-center rounded-pill text-body font-semibold transition-[transform,background-color] duration-[var(--dur-react)] ease-[var(--ease-snap)] hover:-translate-y-0.5",
                  plan.featured
                    ? "bg-accent-fill text-on-accent shadow-float hover:bg-accent-hover"
                    : "bg-surface text-ink-strong ring-1 ring-ink/[0.1] hover:bg-raised",
                )}
              >
                {plan.cta}
              </Link>
            </article>
          );
        })}

        {/* First on a phone, where the cards and lists are one long column. */}
        <p className="order-first rounded-2xl bg-accent-soft px-5 py-3.5 text-balance text-center text-caption leading-relaxed text-ink md:order-none md:col-span-3">
          <span className="font-semibold text-ink-strong">You can&rsquo;t pay online yet, and nothing here will charge you.</span>{" "}
          Start free, then write to us from Settings and we turn on Plus or Pro by hand.
        </p>

        {/* The feature panels, on the second row. */}
        {PRICING_PLANS.map((plan, index) => (
          <section key={`${plan.id}-features`} className={cn("rounded-3xl p-6 sm:p-7", FEATURE_ORDER[index], plan.featured ? "bg-tint-sky/60" : "bg-surface/60 ring-1 ring-ink/[0.05]")}>
            <p className="text-caption text-ink-muted">
              {index === 0 ? `${plan.name} includes:` : `Everything in ${PRICING_PLANS[index - 1].name}, plus:`}
            </p>
            <ul className="mt-4 space-y-3">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-3">
                  <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", plan.featured ? "bg-accent/15" : "bg-surface ring-1 ring-ink/[0.08]")}>
                    <Check className={cn("size-3", plan.featured ? "text-accent" : "text-ink-muted")} strokeWidth={3} />
                  </span>
                  <span className="text-body leading-snug text-ink">{feature}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

/** The figure, rendered at its value; springs to the next one on change. */
function Price({ value, reduced }: { value: number; reduced: boolean }) {
  const spring = useSpring(value, { stiffness: 260, damping: 28 });
  const text = useTransform(spring, (latest) => String(Math.round(latest)));
  React.useEffect(() => {
    if (reduced) spring.jump(value);
    else spring.set(value);
  }, [value, reduced, spring]);
  return <motion.span>{text}</motion.span>;
}
