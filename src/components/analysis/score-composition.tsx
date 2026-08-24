"use client";

import * as React from "react";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { toneForScore } from "@/lib/scoring/tone";
import type { DimensionScore } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * How the score is built, as one object.
 *
 * This replaces three cards of prose that between them said "skills is 68,
 * experience is 95, industry is 100" — figures the reader then had to weigh
 * against seven different percentages to work out which one actually moved the
 * total. Nobody does that arithmetic.
 *
 * The chart does it instead. Every dimension is a column whose **width is its
 * weight** and whose **fill height is its score**, so the ink a dimension puts
 * on the page is literally its contribution to the number above. A weak 5%
 * dimension is a sliver; a weak 30% one is the hole in the middle of the chart
 * you cannot miss.
 *
 * Selecting a column swaps the readout underneath rather than opening a
 * tooltip — the explanation belongs in the layout, not floating over it, and it
 * keeps the whole thing usable by keyboard and on touch.
 */

const TONE_FILL: Record<string, string> = {
  positive: "bg-positive",
  neutral: "bg-accent",
  caution: "bg-caution",
  negative: "bg-negative",
};

/*
 * The glow is gone.
 *
 * These four rules put an 18px coloured halo behind each column of the score
 * chart, and after the flattening pass they were the last shadows left in the
 * product — one page carrying seven glowing bars against a system where nothing
 * else casts anything.
 *
 * A glow is also the wrong encoding. The column's height is the value and its
 * fill is the tone; a halo adds a third channel that says nothing the first two
 * did not, and on a light ground it mostly reads as the bar being out of focus.
 */
const TONE_GLOW: Record<string, string> = {
  positive: "",
  neutral: "",
  caution: "",
  negative: "",
};

export function ScoreComposition({
  dimensions,
  score,
}: {
  dimensions: DimensionScore[];
  score: number;
}) {
  const [ref, inView] = useInViewOnce<HTMLDivElement>({ amount: 0.2 });
  const [selected, setSelected] = React.useState<string>(() => {
    // Open on the dimension that moved the total furthest from average — the
    // one the reader most needs the explanation for.
    const ranked = [...dimensions].sort(
      (a, b) => Math.abs(b.score - 55) * b.weight - Math.abs(a.score - 55) * a.weight,
    );
    return ranked[0]?.key ?? dimensions[0]?.key ?? "";
  });

  const active = dimensions.find((d) => d.key === selected) ?? dimensions[0];

  return (
    <div ref={ref} className="panel overflow-hidden">
      <div className="flex items-end gap-1.5 px-5 pt-6 sm:gap-2 sm:px-7">
        {dimensions.map((dimension, index) => {
          const tone = toneForScore(dimension.score);
          const isActive = dimension.key === selected;
          const fill = Math.max(4, Math.min(100, dimension.score));

          return (
            <button
              key={dimension.key}
              type="button"
              onClick={() => setSelected(dimension.key)}
              aria-pressed={isActive}
              title={`${dimension.label}: ${dimension.score} of 100, ${Math.round(dimension.weight * 100)}% of the score`}
              className={cn(
                "focus-ring group relative rounded-t-lg transition-opacity duration-200",
                isActive ? "opacity-100" : "opacity-55 hover:opacity-85",
              )}
              // Width is the weight. This is the whole idea of the chart.
              style={{ flexGrow: dimension.weight * 100, flexBasis: 0 }}
            >
              {/* The track a column sits in, so an empty score still reads as a place. */}
              <span className="relative flex h-[168px] w-full items-end overflow-hidden rounded-t-lg bg-ink/[0.04] sm:h-[196px]">
                <span
                  className={cn(
                    "w-full rounded-t-md transition-[height] duration-[900ms] ease-[var(--ease-out)]",
                    TONE_FILL[tone],
                    isActive && TONE_GLOW[tone],
                  )}
                  style={{
                    height: inView ? `${fill}%` : "0%",
                    transitionDelay: `${index * 70}ms`,
                  }}
                />
              </span>

              <span className="mt-2 block text-center">
                <span
                  className={cn(
                    "tabular block text-body font-semibold leading-none transition-colors",
                    isActive ? "text-ink-strong" : "text-ink-muted",
                  )}
                >
                  {dimension.score}
                </span>
                <span className="mt-1 block truncate text-meta text-ink-subtle">
                  {Math.round(dimension.weight * 100)}%
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* The readout. One dimension explained at a time, in the layout.
          Separated by its own tint rather than by a rule on top of that tint —
          two separators for one edge is one more than the edge needs. */}
      <div className="mt-6 bg-raised/70 px-5 py-6 sm:px-7">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="text-lead font-semibold text-ink-strong">{active?.label}</p>
          <p className="text-caption text-ink-subtle">
            {Math.round((active?.weight ?? 0) * 100)}% of the total · scored{" "}
            <span className="tabular text-ink">{active?.score}</span> of 100
          </p>
        </div>
        <p className="mt-2 max-w-2xl text-body leading-relaxed text-ink-muted">
          {active?.rationale}
        </p>
      </div>

      {/* The sum, stated plainly so the chart is auditable rather than decorative. */}
      <div className="flex items-center justify-between gap-4 bg-raised/50 px-5 py-3.5 sm:px-7">
        <p className="text-caption text-ink-subtle">
          Seven weighted dimensions, summed
        </p>
        <p className="flex items-baseline gap-1">
          <AnimatedNumber
            value={score}
            className="tabular display text-h3 leading-none text-ink-strong"
          />
          <span className="text-caption text-ink-subtle">/100</span>
        </p>
      </div>
    </div>
  );
}
