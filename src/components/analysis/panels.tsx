"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { cn, positionLabel } from "@/lib/utils";

/**
 * The horizontal building blocks.
 *
 * ## The composition problem these solve
 *
 * The analysis was correct and it was a column. Every section stacked under the
 * last one, so a reader saw one idea at a time and had to hold the previous
 * five in their head — which is what makes an interface feel like a document
 * rather than an instrument.
 *
 * A workspace puts related quantities **beside** each other, because comparison
 * is the point: a score means little until it sits next to the number of
 * requirements it came from, and a gap means little until its cost is on the
 * same line.
 *
 * ## Why these are not cards
 *
 * A row of four bordered boxes is the reflex, and it is the thing that makes a
 * page look like a template. These separate with **alignment, a single hairline
 * between cells, and space** — no border around the group, no fill, no shadow.
 * The structure comes from everything lining up, which is also what makes it
 * survive being read quickly.
 *
 * ## Collapsing
 *
 * Every one of these degrades to a stack on a phone, and the dividers flip from
 * vertical to horizontal with it. A horizontal group that becomes a horizontal
 * scroll on a 375px screen is a worse layout than the column it replaced.
 */

/* ------------------------------------------------------------ KPI strip --- */

export interface Kpi {
  label: string;
  value: React.ReactNode;
  /** A short qualifier under the value: units, a denominator, a caveat. */
  detail?: React.ReactNode;
  tone?: "default" | "positive" | "negative";
}

/**
 * Four quantities on one line, divided by hairlines.
 *
 * The first cell is deliberately given no more weight than the others. A KPI
 * strip where one number is huge is not a strip, it is a headline with three
 * footnotes — and the reason to put these together is that they are read as a
 * set.
 */
export function KpiStrip({ items, className }: { items: Kpi[]; className?: string }) {
  return (
    <dl
      className={cn(
        "grid gap-2",
        /*
          Columns track the item count exactly.

          This was `>= 4 ? 4 : 3`, which is correct for three or four figures
          and leaves a dead cell for two — a bare rectangle of the divider
          colour sitting where a fourth number used to be, which reads as a
          panel that failed to load rather than as a strip of two. It matters
          now because the verdict strip is deliberately two: the other two
          figures moved to the impact plan, where they move.
        */
        items.length <= 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2",
        items.length >= 4 && "lg:grid-cols-4",
        items.length === 3 && "lg:grid-cols-3",
        className,
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="tile px-5 py-5">
          <dt className="text-caption text-ink-subtle">{item.label}</dt>
          <dd
            className={cn(
              "tabular display mt-2.5 text-h2 leading-none",
              item.tone === "positive" && "text-positive",
              item.tone === "negative" && "text-negative",
              (!item.tone || item.tone === "default") && "text-ink-strong",
            )}
          >
            {item.value}
          </dd>
          {item.detail ? (
            <p className="mt-2 text-caption leading-snug text-ink-muted">{item.detail}</p>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

/* ---------------------------------------------------------- Split panel --- */

/**
 * Two or three analytical cells on one row, sharing a hairline grid.
 *
 * `gap-px` over a line-coloured ground draws every divider at once — one
 * hairline between neighbours rather than a border on each cell, which would
 * double every internal edge.
 */
export function Panels({
  children,
  cols = 2,
  className,
}: {
  children: React.ReactNode;
  /** `1` is a full-bleed panel that still sits in the shared hairline grid. */
  cols?: 1 | 2 | 3;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-2",
        cols === 1 ? "" : cols === 2 ? "md:grid-cols-2" : "md:grid-cols-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Panel({
  label,
  aside,
  children,
  footnote,
  className,
}: {
  label: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  footnote?: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("tile flex flex-col px-5 py-5 sm:px-6 sm:py-6", className)}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-caption text-ink-subtle">{label}</h3>
        {aside ? <span className="text-caption text-ink-subtle">{aside}</span> : null}
      </header>
      <div className="mt-4 flex-1">{children}</div>
      {footnote ? (
        <p className="mt-4 text-caption leading-relaxed text-ink-subtle">{footnote}</p>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------- Coverage split --- */

export interface CoverageCell {
  label: string;
  count: number;
  items: string[];
  tone: "positive" | "caution" | "negative";
}

/**
 * What you have, what they want, what is missing — beside each other.
 *
 * The three-way split is the shape of the underlying question, and putting the
 * three counts on separate rows made a reader compute the comparison that the
 * layout should be doing for them.
 *
 * Each column names up to five of its members. Five is enough to make the
 * category concrete and few enough that the columns stay the same height; the
 * remainder is counted rather than listed, because a column of twenty-two
 * strings is a list again.
 */
export function CoverageSplit({ cells }: { cells: CoverageCell[] }) {
  const total = cells.reduce((sum, cell) => sum + cell.count, 0);

  return (
    <Panels cols={3}>
      {cells.map((cell) => (
        <Panel
          key={cell.label}
          label={cell.label}
          aside={
            total > 0 ? `${Math.round((cell.count / total) * 100)}%` : undefined
          }
        >
          <p
            className={cn(
              "tabular display text-figure-sm leading-none",
              cell.tone === "positive" && "text-positive",
              cell.tone === "caution" && "text-caution",
              cell.tone === "negative" && "text-negative",
            )}
          >
            {cell.count}
          </p>
          {cell.items.length ? (
            <ul className="mt-4 space-y-1.5">
              {cell.items.slice(0, 5).map((item) => (
                <li key={item} className="truncate text-caption text-ink-muted" title={item}>
                  {item}
                </li>
              ))}
              {cell.items.length > 5 ? (
                <li className="tabular text-caption text-ink-subtle">
                  and {cell.items.length - 5} more
                </li>
              ) : null}
            </ul>
          ) : (
            <p className="mt-4 text-caption text-ink-subtle">None</p>
          )}
        </Panel>
      ))}
    </Panels>
  );
}

/* --------------------------------------------------------- Ranked bars --- */

export interface RankedItem {
  label: string;
  /** 0–100. */
  value: number;
}

/**
 * A compact ranked bar list, for a panel rather than a full-width section.
 *
 * The label sits above its own bar rather than in a left column: inside a
 * half-width panel a label column steals the space the bar needs to be
 * readable, and at that width a 40% bar and a 55% bar stop being
 * distinguishable.
 */
export function RankedBars({
  items,
  tone = "neutral",
  className,
}: {
  items: RankedItem[];
  tone?: "neutral" | "positive" | "negative";
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <div className={cn("space-y-3", className)}>
      {items.map((item, i) => (
        <div key={item.label}>
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 truncate text-caption text-ink-muted" title={item.label}>
              {item.label}
            </p>
            <p className="tabular shrink-0 text-caption text-ink-strong">
              {Math.round(item.value)}
            </p>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sunken">
            <motion.div
              className={cn(
                "h-full rounded-full",
                tone === "neutral" && "bg-ink-strong",
                tone === "positive" && "bg-positive-fill",
                tone === "negative" && "bg-negative-fill",
              )}
              initial={reduced ? false : { width: 0 }}
              animate={{ width: `${Math.max(2, item.value)}%` }}
              transition={{
                duration: 0.55,
                ease: [0.4, 0, 0.6, 1],
                delay: reduced ? 0 : i * 0.05,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------ Position --- */

/**
 * Where this application sits, on one line.
 *
 * A percentile marker on a track, with the modelled competitive threshold
 * marked. This replaces a scatter plot: the plot showed a cohort of dots on two
 * axes and the honest answer is one-dimensional, so the second axis was
 * decoration that implied more measurement than exists.
 */
export function PositionTrack({
  percentile,
  thresholdPercentile,
}: {
  percentile: number;
  thresholdPercentile: number | null;
}) {
  const reduced = useReducedMotion();
  const clears = thresholdPercentile !== null && percentile >= thresholdPercentile;

  return (
    <div>
      {/*
        A band, not an ordinal.

        This read "82nd percentile" in the largest type on the panel. The
        percentile is `100 / (1 + exp(-(score - 58) / 11))` — the score itself,
        re-expressed, measuring no candidates at all. Presented as an ordinal it
        is the most confident-looking figure in the product and the one with the
        least behind it, and its precision is fabricated besides: 101 scores map
        onto 63 percentiles, so the unit digit distinguishes nothing.

        The band says what can honestly be said, and the word "modelled" is on
        the same line rather than in a footnote below the fold.
      */}
      <div className="flex items-baseline gap-2">
        <p className="display text-figure-sm leading-none text-ink-strong">
          {positionLabel(percentile)}
        </p>
      </div>
      <p className="mt-1 text-caption text-ink-muted">
        of what this job is asking for
      </p>

      <div className="relative mt-5 h-1.5 rounded-full bg-sunken">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full bg-ink-strong"
          initial={reduced ? false : { width: 0 }}
          animate={{ width: `${percentile}%` }}
          transition={{ duration: 0.6, ease: [0.4, 0, 0.6, 1] }}
        />
        {thresholdPercentile !== null ? (
          <span
            aria-hidden
            className="absolute -top-1 h-3.5 w-px bg-ink/40"
            style={{ left: `${thresholdPercentile}%` }}
          />
        ) : null}
      </div>

      {thresholdPercentile !== null ? (
        <p className="mt-3 text-caption leading-relaxed text-ink-muted">
          {clears
            ? "You are above the bar this job sets."
            : "You are below the bar this job sets."}
        </p>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------- Claim vs show --- */

/**
 * What the CV claims against what it demonstrates.
 *
 * This is the most useful thing the engine knows that a candidate cannot see
 * for themselves. A skills list is a claim; a role bullet is evidence, and
 * screening weights the two very differently. Someone with fourteen skills
 * listed and four demonstrated is not short of skills — they are short of
 * *proof*, and that is a completely different evening's work.
 */
export function ClaimVsShown({
  demonstrated,
  claimedOnly,
  className,
}: {
  demonstrated: number;
  claimedOnly: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const total = demonstrated + claimedOnly;
  if (!total) return null;

  return (
    <div className={className}>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-sunken">
        <motion.div
          className="h-full bg-positive-fill"
          initial={reduced ? false : { width: 0 }}
          animate={{ width: `${(demonstrated / total) * 100}%` }}
          transition={{ duration: 0.55, ease: [0.4, 0, 0.6, 1] }}
        />
        <motion.div
          className="h-full bg-caution-fill"
          initial={reduced ? false : { width: 0 }}
          animate={{ width: `${(claimedOnly / total) * 100}%` }}
          transition={{ duration: 0.55, ease: [0.4, 0, 0.6, 1], delay: 0.08 }}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <Figure
          value={demonstrated}
          label="proven in a job"
          tone="positive"
        />
        <Figure value={claimedOnly} label="only in your skills list" tone="caution" />
      </div>
    </div>
  );
}

function Figure({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: "positive" | "caution";
}) {
  return (
    <div>
      <p className="flex items-center gap-2">
        <span
          aria-hidden
          className={cn(
            "size-2 shrink-0 rounded-full",
            tone === "positive" ? "bg-positive-fill" : "bg-caution-fill",
          )}
        />
        <AnimatedNumber
          value={value}
          className="tabular display text-h3 leading-none text-ink-strong"
        />
      </p>
      <p className="mt-1.5 text-caption leading-snug text-ink-muted">{label}</p>
    </div>
  );
}

/* ------------------------------------------------------- Evidence basis --- */

/**
 * What each conclusion rests on — observed, or inferred.
 *
 * This is the honest version of "confidence". The engine computes no
 * confidence score, and attaching a percentage to each finding would be
 * inventing a measurement the product does not make — the exact
 * false-precision this product exists not to do.
 *
 * What it *does* know is the basis: a claim drawn from a source it can quote,
 * against one reasoned from the listing. That distinction is real, checkable,
 * and more useful than a number, because it tells you which conclusions you can
 * verify yourself.
 */
export function EvidenceBasis({
  observed,
  inferred,
  className,
}: {
  observed: number;
  inferred: number;
  className?: string;
}) {
  const total = observed + inferred;
  if (!total) return null;

  return (
    <div className={className}>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-sunken">
        <div
          className="h-full bg-ink-strong"
          style={{ width: `${(observed / total) * 100}%` }}
        />
        <div
          className="h-full bg-ink/[0.28]"
          style={{ width: `${(inferred / total) * 100}%` }}
        />
      </div>
      <dl className="mt-4 space-y-2.5">
        <BasisRow value={observed} label="quoted from a source" strong />
        <BasisRow value={inferred} label="inferred from the listing" />
      </dl>
    </div>
  );
}

function BasisRow({
  value,
  label,
  strong = false,
}: {
  value: number;
  label: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline gap-2.5">
      <span
        aria-hidden
        className={cn(
          "size-2 shrink-0 translate-y-[-1px] rounded-full",
          strong ? "bg-ink-strong" : "bg-ink/[0.28]",
        )}
      />
      <dt className="tabular text-body text-ink-strong">{value}</dt>
      <dd className="text-caption text-ink-muted">{label}</dd>
    </div>
  );
}
