"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { PenLine, TrendingUp } from "lucide-react";
import type { RecurringGap } from "@/lib/db/store";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/**
 * The gaps that keep coming back.
 *
 * The most useful thing a job-search product can tell someone is not about the
 * job in front of them — it is the pattern across everything they have looked
 * at. "Kubernetes was required by four of the roles you targeted and your CV
 * evidenced it in none of them" is a piece of information that changes what
 * somebody does with their next month.
 *
 * The split between writing problems and experience gaps is the point. One is
 * an afternoon; the other is a quarter. Presenting them in the same list
 * without distinguishing them would waste the insight.
 */
/*
 * `ink-muted`, not `ink-subtle`.
 *
 * These lines used to sit on a grey tile inside the card, and the tile was
 * removed because a box holding one list inside a box holding one list is
 * chrome. What the tile was quietly also doing was giving `ink-subtle` a
 * surface it was tuned for: on the peach card underneath, the same colour
 * measures 4.14:1, which is not quiet, it is unreadable.
 *
 * `ink-subtle` is a token for white and raised grey. On a tint, the step
 * below body text is `ink-muted`.
 */
export function RecurringGaps({ gaps }: { gaps: RecurringGap[] }) {
    const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();

  const max = Math.max(...gaps.map((gap) => gap.timesShort), 1);

  return (
    <div ref={ref} className="space-y-3">
      {gaps.map((gap, index) => (
        <div key={gap.canonical}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <div className="flex items-center gap-2">
              <span className="text-body font-semibold text-ink-strong">{gap.skill}</span>
              <Badge tone={gap.fixableByWriting ? "neutral" : "caution"}>
                {gap.fixableByWriting ? (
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
            </div>
            <span className="tabular text-caption text-ink-muted">
              short in {gap.timesShort} of {gap.timesRequired} roles that required it
            </span>
          </div>

          <div className="mt-2 h-2 overflow-hidden rounded-full bg-sunken">
            <motion.div
              className={cn(
                "h-full rounded-full",
                gap.fixableByWriting ? "bg-caution-fill" : "bg-negative-fill",
              )}
              initial={reduced ? false : { width: 0 }}
              animate={inView ? { width: `${(gap.timesShort / max) * 100}%` } : {}}
              transition={{
                duration: 0.55,
                delay: reduced ? 0 : index * 0.06,
                ease: [0.22, 1, 0.36, 1],
              }}
            />
          </div>

          <p className="mt-1.5 text-caption leading-relaxed text-ink-muted">
            {gap.companies.slice(0, 3).join(", ")}
            {gap.companies.length > 3 ? ` and ${gap.companies.length - 3} more` : ""}
            {gap.pointsCost > 0 ? (
              <>
                {" "}
                · costing roughly{" "}
                <span className="tabular font-semibold text-ink">{gap.pointsCost} points</span>{" "}
                across those applications
              </>
            ) : null}
          </p>
        </div>
      ))}

      <p className="pt-3 text-caption leading-relaxed text-ink-muted">
        A <span className="font-semibold text-ink-muted">writing gap</span> means
        every listing that asked for it found the skill in your CV but never saw
        it demonstrated — fixable by rewording work you have already done. An{" "}
        <span className="font-semibold text-ink-muted">experience gap</span> means
        at least one listing found no trace of it at all.
      </p>
    </div>
  );
}
