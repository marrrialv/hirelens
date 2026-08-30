"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { DURATION, EASE_SNAP } from "@/lib/motion";
import type { DimensionScore } from "@/lib/types";
import { Meter } from "@/components/ui/meter";
import { cn } from "@/lib/utils";

/**
 * "How this score is calculated."
 *
 * The whole model, visible: every dimension, its weight, its sub-score, and the
 * sentence explaining how that sub-score was reached. A score a candidate
 * cannot interrogate is a score they cannot act on.
 */
export function ScoreBreakdown({ dimensions }: { dimensions: DimensionScore[] }) {
  const [open, setOpen] = React.useState<string | null>(null);
  const reduced = useReducedMotion();

  return (
    /* `.panel`, not a hand-rolled border+background pair — this was the last
       surface in the analysis still drawing itself, so it drifted out of the
       theme the moment the tokens moved. The header no longer carries a rule
       under it either; the padding below it already says where it ends. */
    <div className="panel overflow-hidden">
      {/*
        No heading of its own.

        Both call sites nest this inside a `<details>` whose summary already
        reads "How this score is calculated" — so opening it showed that
        sentence twice, forty pixels apart, which reads as a rendering fault
        rather than as structure. The one useful part of the old block was the
        instruction, and that belongs on the rows it describes.
      */}
      <div className="px-5 pb-1 pt-5">
        <p className="text-body text-ink-muted">
          Select any row to see the reasoning behind it.
        </p>
      </div>

      <ul className="mt-3 divide-y divide-line/60">
        {dimensions.map((dimension) => {
          const expanded = open === dimension.key;
          return (
            <li key={dimension.key}>
              <button
                type="button"
                onClick={() => setOpen(expanded ? null : dimension.key)}
                aria-expanded={expanded}
                /*
                  Recomposed below `sm`, not shrunk.

                  The row is five fixed-width columns — a 176px label, a 48px
                  weight, the meter, a 32px score and a chevron — which need
                  374px inside the 325px a 375px phone actually gives it. The
                  chevron was pushed past the panel edge and clipped.

                  On a phone the label takes its own line and the meter, score
                  and chevron share the next one, so nothing is truncated and
                  the bar still gets real width. The desktop grid is unchanged.
                */
                className="focus-ring flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-left transition-colors hover:bg-raised sm:flex-nowrap"
              >
                <span className="min-w-0 flex-1 text-body text-ink sm:w-44 sm:flex-none sm:shrink-0">
                  {dimension.label}
                  {/*
                    An unassessed dimension is marked where its number is read.

                    Its score is imputed to the average of the dimensions that
                    *were* assessed, so it moves the total by exactly nothing —
                    but the figure still looks like a measurement, and without
                    this a reader has no way to tell which of the seven numbers
                    were actually derived from their CV.
                  */}
                  {!dimension.assessed ? (
                    <span
                      className="ml-2 rounded-full bg-sunken px-1.5 py-0.5 text-meta text-ink-subtle"
                      title="Not enough in the listing or your CV to assess this. It is scored neutrally and does not move your total."
                    >
                      not assessed
                    </span>
                  ) : null}
                </span>

                <span className="tabular order-1 w-12 shrink-0 text-caption text-ink-subtle sm:order-none">
                  {Math.round(dimension.weight * 100)}%
                </span>

                {/*
                  `Meter`, not a hand-rolled track.

                  This bar had a `transition-[width]` but was rendered at its
                  final width, so it had nothing to transition from — it only
                  ever animated if the score changed, which it never does. It
                  now grows from zero when it scrolls into view, like every
                  other bar in the product, and carries the `progressbar`
                  semantics it was missing.
                */}
                <Meter
                  className="order-1 min-w-[80px] flex-1 sm:order-none"
                  size="sm"
                  delay={0.05}
                  label={`${dimension.label} score`}
                  valueText={`${dimension.score} out of 100`}
                  segments={[
                    {
                      value: dimension.score,
                      className:
                        dimension.score >= 75
                          ? "bg-positive"
                          : dimension.score >= 55
                            ? "bg-dark"
                            : dimension.score >= 40
                              ? "bg-caution"
                              : "bg-negative",
                    },
                  ]}
                />

                <span className="tabular order-1 w-8 shrink-0 text-right text-body font-semibold text-ink sm:order-none">
                  {dimension.score}
                </span>

                <ChevronDown
                  className={cn(
                    "order-1 size-3.5 shrink-0 text-ink-subtle transition-transform duration-[var(--dur-react)] ease-[var(--ease-snap)] sm:order-none",
                    expanded && "rotate-180",
                  )}
                />
              </button>

              {/*
                The panel opens; it does not appear.

                This was `animate-fade-in` on a plain conditional, so the
                explanation faded in while every row below it jumped down by its
                full height in a single frame. Fading the thing that arrives
                while teleporting everything around it is the worst of both —
                the reader's eye follows the fade and loses the row they were
                reading. Height is the one property allowed to animate here,
                because there is no transform that opens a box.

                `EASE_SNAP` rather than the house curve: this answers a click,
                and the symmetric curve spends its first 30ms going nowhere.
              */}
              <AnimatePresence initial={false}>
                {expanded ? (
                  <motion.div
                    initial={reduced ? false : { height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { duration: DURATION.fast, ease: EASE_SNAP }
                    }
                    className="overflow-hidden bg-raised/70"
                  >
                    <div className="px-5 pb-5 pt-1">
                      <p className="max-w-3xl text-body leading-relaxed text-ink">
                        {dimension.rationale}
                      </p>
                      {dimension.detail.length ? (
                        <ul className="mt-3 space-y-1.5">
                          {dimension.detail.map((line) => (
                            <li
                              key={line}
                              className="text-body leading-relaxed text-ink-muted"
                            >
                              {line}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
