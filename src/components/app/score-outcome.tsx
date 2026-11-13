"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { EASE_OUT } from "@/lib/motion";
import type { Application } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Score against what actually happened.
 *
 * This is the chart that holds the product to account. Every application the
 * candidate has scored is plotted against how far it got, so they can see for
 * themselves whether a high score has been worth anything in their search. If
 * the dots show no relationship, that is a real answer and they should trust
 * the number less — showing this is a bet that the score holds up, and it would
 * be dishonest to compute it and only display it when it flatters us.
 *
 * The band boundaries come from the scoring model, and are drawn so a candidate
 * can see which side of them their outcomes fall.
 */

const OUTCOME_TIERS = [
  { label: "Offer", stages: ["offer"], y: 1, tone: "bg-positive-fill" },
  { label: "Final", stages: ["final"], y: 0.78, tone: "bg-positive-fill/70" },
  { label: "Interview", stages: ["interview"], y: 0.56, tone: "bg-accent" },
  { label: "Assessment", stages: ["assessment"], y: 0.34, tone: "bg-ink-muted" },
  { label: "Applied", stages: ["applied"], y: 0.16, tone: "bg-ink-subtle" },
  { label: "Rejected", stages: ["rejected"], y: 0, tone: "bg-negative-fill/70" },
] as const;

export function ScoreOutcome({ applications }: { applications: Application[] }) {
    const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();

  const points = React.useMemo(
    () =>
      applications
        .filter((application) => typeof application.score === "number")
        .map((application) => {
          const tier = OUTCOME_TIERS.find((entry) =>
            (entry.stages as readonly string[]).includes(application.stage),
          );
          return tier
            ? {
                id: application.id,
                score: application.score as number,
                company: application.company,
                tier,
              }
            : null;
        })
        .filter((point): point is NonNullable<typeof point> => point !== null),
    [applications],
  );

  if (points.length < 3) return null;

  // Does a higher score actually track a better outcome for this person? Stated
  // plainly, including when it doesn't.
  const reached = points.filter((point) => point.tier.y >= 0.56);
  const didNot = points.filter((point) => point.tier.y < 0.56);
  const mean = (group: typeof points) =>
    group.length ? group.reduce((sum, point) => sum + point.score, 0) / group.length : null;
  const reachedMean = mean(reached);
  const missedMean = mean(didNot);

  return (
    <div ref={ref}>
      {/*
        One coordinate system.

        The dots used to be placed with `left: calc(84px + score% * 0.82)`
        while the axis labels were laid out by a flex row with `pl-[84px]` and
        four `flex-1` cells — two unrelated systems over the same plot, against
        a gutter that is actually 92px. The dots did not land on the ticks they
        claimed. On the one chart whose entire job is letting someone audit the
        score, that is the worst possible defect.
        Now the plot area is a single positioned box inset past the labels, and
        both the dots and the ticks are percentages *of that box*.
      */}
      <div className="panel relative h-64">
        {/* Outcome gridlines */}
        {OUTCOME_TIERS.map((tier) => (
          <div
            key={tier.label}
            className="absolute inset-x-0 flex items-center gap-2"
            style={{ bottom: `${8 + tier.y * 80}%` }}
          >
            <span className="w-20 shrink-0 pl-3 text-meta text-ink-subtle">
              {tier.label}
            </span>
            <span className="h-px flex-1 bg-line" />
          </div>
        ))}

        {/* The plot area: everything right of the tier labels. */}
        <div className="absolute bottom-0 left-[92px] right-3 top-0">
          {points.map((point, index) => (
            <motion.span
              key={point.id}
              className={cn(
                "absolute size-3 rounded-full ring-2 ring-surface",
                point.tier.tone,
              )}
              /*
                The centring translate lives in motion's `style`, not in
                `-translate-x-1/2` classes. Motion writes a single inline
                `transform` to drive the scale animation, which silently
                overwrites any transform utility on the same element — so the
                class-based version left every dot exactly half its own width
                (6px, 1.1% of the plot) right of and below its true position.
                A uniform offset is easy to miss and still wrong.
              */
              style={{
                left: `${point.score}%`,
                bottom: `${8 + point.tier.y * 80}%`,
                x: "-50%",
                y: "50%",
              }}
              /*
                0.6, not 0. A dot that grows from nothing reads as being drawn;
                one that arrives slightly small and settles reads as landing —
                which is what a plotted measurement should look like. The curve
                is the house entrance curve rather than a fourth hand-written
                bezier that was within rounding of it.
              */
              initial={reduced ? false : { scale: 0.6, opacity: 0 }}
              animate={inView ? { scale: 1, opacity: 1 } : {}}
              transition={{
                duration: 0.35,
                delay: reduced ? 0 : 0.1 + index * 0.045,
                ease: EASE_OUT,
              }}
            >
              <span className="sr-only">
                {point.company}: {point.score} out of 100, reached{" "}
                {point.tier.label}
              </span>
            </motion.span>
          ))}

          {/* Ticks, in the same box and therefore on the same scale. */}
          {[0, 25, 50, 75, 100].map((tick) => (
            <span
              key={tick}
              className="tabular absolute bottom-1 -translate-x-1/2 text-meta text-ink-subtle"
              style={{ left: `${tick}%` }}
            >
              {tick}
            </span>
          ))}
        </div>
      </div>

      {reachedMean !== null && missedMean !== null ? (
        <p className="mt-3 text-body leading-relaxed text-ink-muted">
          Applications that reached an interview scored{" "}
          <span className="tabular font-semibold text-ink">{Math.round(reachedMean)}</span> on
          average; those that did not scored{" "}
          <span className="tabular font-semibold text-ink">{Math.round(missedMean)}</span>.{" "}
          {reachedMean - missedMean >= 5
            ? "In your search so far, the score has tracked your outcomes."
            : "In your search so far, the score has not clearly separated your outcomes — treat it as one input rather than the deciding one."}
        </p>
      ) : null}
    </div>
  );
}
