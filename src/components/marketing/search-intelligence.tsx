"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { PenLine, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/**
 * The cross-search view, on the landing page.
 *
 * One analysis tells you about one employer. The pattern across a whole search
 * is a different and more valuable thing, and it is the part of the product
 * that no single-shot CV checker can produce — so it is worth showing before
 * someone signs up rather than hiding it behind the dashboard.
 *
 * Bars animate on entry with a stagger; the numbers hold still. Movement is for
 * drawing the eye down the list, not for making a figure look impressive while
 * it is unreadable.
 */

const GAPS = [
  {
    skill: "Kubernetes",
    short: 5,
    required: 6,
    kind: "experience" as const,
    companies: "Cloudflare, Datadog, Render and 2 more",
    cost: 14,
  },
  {
    skill: "System design",
    short: 4,
    required: 7,
    kind: "experience" as const,
    companies: "Stripe, Linear, Ramp and 1 more",
    cost: 11,
  },
  {
    skill: "Distributed systems",
    short: 3,
    required: 5,
    kind: "writing" as const,
    companies: "Stripe, Cloudflare, Ramp",
    cost: 6,
  },
  {
    skill: "Terraform",
    short: 2,
    required: 3,
    kind: "writing" as const,
    companies: "Datadog, Render",
    cost: 4,
  },
];

export function SearchIntelligence() {
    const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();

  const max = Math.max(...GAPS.map((gap) => gap.short));

  return (
    <div ref={ref} className="space-y-4">
      {GAPS.map((gap, index) => (
        <div key={gap.skill}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="flex items-center gap-2">
              <span className="text-body font-semibold text-ink-strong">{gap.skill}</span>
              <Badge tone={gap.kind === "writing" ? "neutral" : "caution"}>
                {gap.kind === "writing" ? (
                  <>
                    <PenLine className="size-3" />
                    Writing gap
                  </>
                ) : (
                  <>
                    <TrendingUp className="size-3" />
                    Experience gap
                  </>
                )}
              </Badge>
            </span>
            <span className="tabular text-caption text-ink-subtle">
              short in {gap.short} of {gap.required} roles that required it
            </span>
          </div>

          <div className="mt-2 h-2 overflow-hidden rounded-full bg-sunken">
            <motion.div
              className={cn(
                "h-full rounded-full",
                gap.kind === "writing" ? "bg-caution" : "bg-negative",
              )}
              initial={reduced ? false : { width: 0 }}
              animate={inView ? { width: `${(gap.short / max) * 100}%` } : {}}
              transition={{
                duration: 0.6,
                delay: reduced ? 0 : index * 0.09,
                ease: [0.22, 1, 0.36, 1],
              }}
            />
          </div>

          <p className="mt-1.5 text-caption leading-relaxed text-ink-muted">
            {gap.companies} · costing roughly{" "}
            <span className="tabular font-semibold text-ink">{gap.cost} points</span> across
            those applications
          </p>
        </div>
      ))}
    </div>
  );
}
