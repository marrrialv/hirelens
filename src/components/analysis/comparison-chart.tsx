"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import type { AnalysisResult, DimensionKey } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The same seven dimensions, side by side across two or three applications.
 *
 * ## Grouped bars, not a radar
 *
 * A radar chart is the reflex for "compare N things across M axes" and it is
 * almost always the wrong one: area on a radar is a function of the arbitrary
 * order the axes happen to be in, so rotating the same data changes which
 * profile looks bigger. Grouped bars on a shared baseline are boring and
 * readable, and comparison is the whole job here.
 *
 * ## Grey, and one step per application
 *
 * The series are steps down a single grey ramp rather than different hues.
 * These are not categories with meanings — they are "this application" and
 * "that application" — and the moment they get colours, the reader starts
 * hunting for what blue means. The legend names them once; after that the
 * ordering carries it, because the ramp is monotonic and the legend is in the
 * same order.
 *
 * Rows are sorted by the widest gap between applications, so the dimensions
 * where the applications actually differ come first. That is the entire reason
 * someone opened a comparison, and sorting by dimension weight instead would
 * bury it.
 */

const SERIES = ["bg-viz-1", "bg-viz-3", "bg-viz-5"] as const;

export function ComparisonChart({
  analyses,
  className,
}: {
  analyses: AnalysisResult[];
  className?: string;
}) {
  const reduced = useReducedMotion();

  const rows = React.useMemo(() => {
    if (!analyses.length) return [];
    const keys = analyses[0].dimensions.map((dimension) => ({
      key: dimension.key as DimensionKey,
      label: dimension.label,
    }));

    return keys
      .map(({ key, label }) => {
        const values = analyses.map(
          (analysis) =>
            analysis.dimensions.find((dimension) => dimension.key === key)?.score ?? 0,
        );
        return {
          key,
          label,
          values,
          spread: Math.max(...values) - Math.min(...values),
        };
      })
      .sort((a, b) => b.spread - a.spread);
  }, [analyses]);

  if (analyses.length < 2 || !rows.length) return null;

  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {analyses.map((analysis, i) => (
          <span
            key={analysis.id}
            className="flex min-w-0 items-center gap-2 text-caption text-ink-muted"
          >
            <span
              aria-hidden
              className={cn("size-2.5 shrink-0 rounded-full", SERIES[i % SERIES.length])}
            />
            <span className="truncate">{analysis.job.company}</span>
          </span>
        ))}
      </div>

      <div
        className="mt-6 space-y-5"
        role="img"
        aria-label={rows
          .map(
            (row) =>
              `${row.label}: ${row.values
                .map((v, i) => `${analyses[i].job.company} ${Math.round(v)}`)
                .join(", ")}`,
          )
          .join(". ")}
      >
        {rows.map((row, rowIndex) => (
          <div key={row.key}>
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-caption text-ink-muted">{row.label}</p>
              {row.spread >= 15 ? (
                <p className="tabular text-meta text-ink-subtle">
                  {Math.round(row.spread)} apart
                </p>
              ) : null}
            </div>

            <div className="mt-2 space-y-1.5">
              {row.values.map((value, i) => (
                <div key={analyses[i].id} className="flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-sunken">
                    <motion.div
                      className={cn("h-full rounded-full", SERIES[i % SERIES.length])}
                      initial={reduced ? false : { width: 0 }}
                      animate={{ width: `${Math.max(1, value)}%` }}
                      transition={{
                        duration: 0.5,
                        ease: [0.4, 0, 0.6, 1],
                        delay: reduced ? 0 : rowIndex * 0.04 + i * 0.05,
                      }}
                    />
                  </div>
                  <span className="tabular w-7 shrink-0 text-right text-caption text-ink-subtle">
                    {Math.round(value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-6 max-w-[58ch] text-caption leading-relaxed text-ink-subtle">
        Ordered by the widest gap between applications, so the dimensions where
        they genuinely differ come first. Each is scored out of 100 against that
        listing&rsquo;s own requirements — the scores are comparable as
        proportions, not as absolute difficulty.
      </p>
    </div>
  );
}
