"use client";

import * as React from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PRICING_PLANS } from "@/lib/pricing";
import { cn } from "@/lib/utils";

/**
 * Plans, composed the way the reference composes them.
 *
 * Two structural ideas, both measured off it rather than eyeballed:
 *
 * 1. **The deciding quantity gets its own panel.** Every comparison eventually
 *    collapses to one number a reader is choosing between — analyses per month,
 *    here. Boxing it means they can decide without reading the feature list.
 *
 * 2. **The feature list is a separate surface, below the card.** Not a tail on
 *    the card: a distinct lighter panel with its own border, offset beneath. It
 *    lets every card end on its call to action at the same height, whatever the
 *    lists underneath are doing — the alignment problem that makes most pricing
 *    tables ragged.
 *
 * The reference runs four tiers; this product has two, and inventing a Plus and
 * a Max to fill the row would be a lie told in layout. Two columns, same
 * composition.
 *
 * `ctaHref` differs by session: a visitor signs up, a signed-in user goes
 * straight to the control that changes their plan. Sending an existing user to
 * the signup form is a dead end.
 */
export function PricingTable({ ctaHref = "/signup" }: { ctaHref?: string }) {
  const [yearly, setYearly] = React.useState(false);

  return (
    <div>
      {/* The billing toggle. One pill, 4px of padding, the active half filled —
          measured at 54px tall on the reference and matched here. */}
      <div className="flex justify-center">
        <div className="inline-flex items-center gap-1 rounded-full border border-line bg-surface/80 p-1 backdrop-blur">
          {(
            [
              { key: false, label: "Monthly" },
              { key: true, label: "Yearly" },
            ] as const
          ).map((option) => (
            <button
              key={String(option.key)}
              type="button"
              onClick={() => setYearly(option.key)}
              aria-pressed={yearly === option.key}
              className={cn(
                "focus-ring rounded-full px-5 py-2.5 text-body transition-colors duration-[var(--dur-react)]",
                yearly === option.key
                  ? "bg-accent-fill font-semibold text-on-accent"
                  : "text-ink-muted hover:text-ink-strong",
              )}
            >
              {option.label}
            </button>
          ))}
          <span className="px-3 text-caption font-semibold text-accent">
            2 months free
          </span>
        </div>
      </div>

      {/*
        Cards and their feature panels are two rows of one grid, not two halves
        of one card. That is what keeps every call to action on the same line.
      */}
      <div className="mt-12 grid grid-cols-1 gap-x-5 gap-y-5 md:grid-cols-2">
        {PRICING_PLANS.map((plan) => {
          const price = yearly ? plan.yearlyMonthly : plan.monthly;
          return (
            <article
              key={plan.id}
              className={cn(
                "panel flex flex-col p-6 sm:p-7",
                plan.featured && "border-accent/30 bg-accent-soft/40",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="display text-h3 text-ink-strong">{plan.name}</p>
                {plan.featured ? (
                  <span className="rounded-pill bg-accent-fill px-2.5 py-1 text-meta font-semibold text-on-accent">
                    Best value
                  </span>
                ) : null}
              </div>

              <p className="mt-2 max-w-[34ch] text-body leading-relaxed text-ink-muted">
                {plan.tagline}
              </p>

              <p className="mt-7 flex items-baseline gap-2">
                <span className="tabular display text-figure-sm leading-none text-ink-strong">
                  {price === 0 ? "Free" : `$${price}`}
                </span>
                {price > 0 ? (
                  <span className="text-lead text-ink-subtle">per month</span>
                ) : null}
              </p>
              <p className="mt-2.5 text-caption text-ink-subtle">
                {price === 0
                  ? "No card required, ever"
                  : yearly
                    ? `$${plan.yearlyMonthly * 12} billed once a year, cancel anytime`
                    : "billed monthly, cancel anytime"}
              </p>

              {/* The deciding quantity, in its own panel. */}
              <div
                className={cn(
                  "mt-7 rounded-lg border px-4 py-3.5",
                  plan.featured
                    ? "border-accent/25 bg-surface/70"
                    : "border-line bg-raised/70",
                )}
              >
                <p className="text-lead leading-snug">
                  <span className="tabular font-semibold text-ink-strong">
                    {plan.highlight.value}
                  </span>{" "}
                  <span className="text-body text-ink-muted">
                    {plan.highlight.unit}
                  </span>
                </p>
                <p className="mt-1 text-caption text-ink-subtle">
                  {plan.highlight.note}
                </p>
              </div>

              <Button
                asChild
                size="lg"
                /* `mt-auto` pins this to the bottom of the card. Without it
                   the featured card's "Best value" badge made its header two
                   pixels taller and the two calls to action no longer shared a
                   line — which was the entire reason for splitting the feature
                   lists into their own row. */
                className={cn("mt-auto w-full pt-7", plan.featured && "shadow-float")}
                variant={plan.featured ? "accent" : "outline"}
              >
                <Link href={ctaHref}>{plan.cta}</Link>
              </Button>
            </article>
          );
        })}

        {/*
          The feature panels, on the second row.

          Quieter than the cards they belong to — a lighter fill and no lift —
          because this is what you read *after* deciding, not what decides it.
        */}
        {PRICING_PLANS.map((plan, index) => (
          <section
            key={`${plan.id}-features`}
            className="rounded-xl border border-line/70 bg-raised/50 p-6 sm:p-7"
          >
            <p className="text-caption text-ink-subtle">
              {index === 0
                ? `${plan.name} includes:`
                : `Everything in ${PRICING_PLANS[index - 1].name}, plus:`}
            </p>
            <ul className="mt-4 space-y-3">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full",
                      plan.featured ? "bg-accent/15" : "bg-ink/[0.07]",
                    )}
                  >
                    <Check
                      className={cn(
                        "size-2.5",
                        plan.featured ? "text-accent" : "text-ink-muted",
                      )}
                      strokeWidth={3}
                    />
                  </span>
                  <span className="text-body leading-relaxed text-ink">
                    {feature}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
