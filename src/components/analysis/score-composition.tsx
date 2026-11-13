"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { toneForScore } from "@/lib/scoring/tone";
import type { DimensionScore } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * How the score is built, as one object — and now as the *only* object.
 *
 * Two encodings, one per question, because the panel is asked two things and a
 * single bar cannot answer both without doing each of them badly.
 *
 *   - **The summary ruler** across the top is the hundred points. Each segment
 *     is as wide as its dimension's weight, so the segments tile; inside each,
 *     the saturated part is what that dimension earned and the pale part is
 *     what it cost. The coloured ink *is* the score. That answers "where did
 *     the hundred points go".
 *   - **The rows** below put every dimension on a common 0-100 track, so the
 *     scores can be compared with each other rather than against seven
 *     different maximums. That answers "how did each one do".
 *
 * Weight is therefore encoded exactly once, in the ruler. The rows carry it as
 * a figure ("11.7 / 30"), never as a second length.
 *
 * ## Why it is no longer a column chart
 *
 * It was a mosaic: width was weight, height was score, seven columns side by
 * side. The idea was right and the form could not carry it.
 *
 *   - **A dimension's name was never on screen.** Each column was labelled with
 *     two numbers ("39" over "30%") and nothing else, so the chart that answers
 *     "where did my score come from" could not tell you what any of it *was*
 *     without clicking a column or hovering for a `title` tooltip. A tooltip
 *     may enhance a chart; it may not be the only way to read one.
 *   - **The 5% columns were about fifty pixels wide.** Their labels were
 *     already `truncate`d, and a name could never have fitted at any width.
 *   - **Selection was drawn with opacity**, which meant the selected column and
 *     an unselected column of the *same* tone rendered as two different
 *     colours — a selected 84 sat darker than an unselected 100 beside it, so
 *     the strongest-looking bar was not the strongest score.
 *   - Seven tall saturated blocks is a lot of ink for seven numbers.
 *
 * Rows fix all four at once: names have a whole column to themselves, a 5%
 * track is a short bar next to readable text rather than an unreadable sliver,
 * selection is a change of surface rather than of colour, and the marks are
 * thin.
 *
 * ## What the rows gained
 *
 * Points earned and points lost, which the mosaic held but never stated. The
 * reader's actual question is not "what did I score on seniority" but "what is
 * costing me the most", and that is `(100 - score) × weight` — a number nobody
 * can do in their head across seven rows with different weights. It is now
 * printed on the row, and the largest one is called out above the chart.
 *
 * ## What it absorbed, historically
 *
 * The page used to render these seven dimensions three times: a `RankedBars`
 * list up top, this chart, and a `ScoreBreakdown` table of expandable rows —
 * the last two sealed inside a `<details>` labelled "How this score is
 * calculated". The per-dimension `detail` lines and the "not assessed" marker
 * came from that table. Both other callers were deleted rather than left
 * rendering quietly.
 */

/*
 * ===================================================================
 * ONE HUE
 * ===================================================================
 *
 * The bars used to be painted by band — green for a strong dimension, red for
 * a weak one, blue in between — which put four saturated colours in one panel
 * and made the chart read as a traffic light. Apple never does this: a Health
 * chart is one colour, and anything the reader needs to know about a value
 * is carried by the number beside it and, at most, a small mark.
 *
 * So every bar is the accent, an unassessed one is grey, and the band lives
 * in a six-pixel dot next to the score. The dot is the only place a semantic
 * fill appears in this panel, and it is small enough that three of them in a
 * column read as annotation rather than as a second chart.
 */
const BAND_DOT: Record<string, string> = {
  positive: "bg-positive-fill",
  /* neutral has no dot: a blue mark beside a blue bar says nothing */
  neutral: "",
  caution: "bg-caution-fill",
  negative: "bg-negative-fill",
};

const BAND_WORD: Record<string, string> = {
  positive: "Strong",
  neutral: "Competitive",
  caution: "Stretch",
  negative: "Weak",
};

/**
 * The column template, shared by the header and every row.
 *
 * Below `sm` the name spans the whole width on its own line and the ruler,
 * score and points sit beneath it; from `sm` the name takes a fixed 208px
 * column so all four line up across rows.
 */
const GRID = cn(
  "grid grid-cols-[minmax(0,1fr)_2rem_4.5rem] gap-x-3 gap-y-1.5",
  "sm:grid-cols-[208px_minmax(0,1fr)_2.25rem_4.75rem] sm:gap-x-4 sm:gap-y-0",
);

/** Points a dimension contributed, and the points it left on the table. */
function points(dimension: DimensionScore) {
  const available = dimension.weight * 100;
  const earned = (dimension.score / 100) * available;
  return { available, earned, lost: available - earned };
}

/** One decimal, but only when there is one — "10" reads better than "10.0". */
function pts(value: number): string {
  return String(Math.round(value));
}

export function ScoreComposition({
  dimensions,
  score,
}: {
  dimensions: DimensionScore[];
  score: number;
}) {
  const [ref, inView] = useInViewOnce<HTMLDivElement>({ amount: 0.2 });
  const reduced = useReducedMotion();
  const [selected, setSelected] = React.useState<string>(() => {
    // Open on the dimension that moved the total furthest from average — the
    // one the reader most needs the explanation for.
    const ranked = [...dimensions].sort(
      (a, b) => Math.abs(b.score - 55) * b.weight - Math.abs(a.score - 55) * a.weight,
    );
    return ranked[0]?.key ?? dimensions[0]?.key ?? "";
  });

  const active = dimensions.find((d) => d.key === selected) ?? dimensions[0];

  /*
   * The single largest loss, which is the one thing worth saying out loud.
   *
   * Only from dimensions that were actually assessed: an unassessed one is
   * scored at the mean of the others precisely so that it moves nothing, and
   * telling somebody they "lost" points to a measurement that was never taken
   * would be inventing a finding out of missing data.
   */
  const biggestLoss = React.useMemo(() => {
    const assessed = dimensions.filter((d) => d.assessed);
    if (!assessed.length) return null;
    const worst = assessed.reduce((a, b) => (points(b).lost > points(a).lost ? b : a));
    return points(worst).lost >= 1 ? { dimension: worst, ...points(worst) } : null;
  }, [dimensions]);

  return (
    <div ref={ref} className="panel overflow-hidden">
      {biggestLoss ? (
        <p className="border-b border-line px-5 py-4 text-body leading-relaxed text-ink-muted sm:px-7">
          Most of what you are missing is in{" "}
          <span className="font-semibold text-ink-strong">
            {biggestLoss.dimension.label.toLowerCase()}
          </span>
          : you lost <span className="tabular">{pts(biggestLoss.lost)}</span> of your{" "}
          <span className="tabular">{pts(100 - score)}</span> missing points there.
        </p>
      ) : null}

      <div className="px-5 py-5 sm:px-7">
        {/*
          ===================================================================
          THE SUMMARY RULER — where the hundred points went
          ===================================================================

          One bar, seven segments, each as wide as its dimension's weight, so
          the segments tile the full hundred points. Inside each, the saturated
          part is what that dimension earned and the pale part is what it cost.
          Read straight across, the coloured ink *is* the score and the pale ink
          is the gap to 100.

          This is the one thing the old mosaic promised and could not deliver.
          Its columns were proportional too, but they stood side by side on a
          common baseline, so nothing ever visually summed — and when the rows
          below were first built with proportional tracks they had the same
          problem for a worse reason: seven bars all starting at x=0 do not
          tile, they just leave most of the column empty.

          Splitting the two jobs fixes both. This bar answers "where did the
          hundred points go"; the rows below answer "how did each dimension
          score", on a common 0-100 scale where they can actually be compared.
        */}
        <div
          className="flex h-3 w-full gap-[2px] overflow-hidden"
          role="img"
          aria-label={`Score composition: ${dimensions
            .map((d) =>
              d.assessed
                ? `${d.label} earned ${pts(points(d).earned)} of ${pts(points(d).available)} points`
                : `${d.label} not assessed, ${pts(points(d).available)} points`,
            )
            .join("; ")}.`}
        >
          {dimensions.map((dimension, index) => {
            /*
              No selection styling on this bar, and specifically no opacity.

              The first version dimmed the unselected segments to 70%, which
              recreated the precise fault this rewrite exists to remove: two
              segments of the same tone rendered as two different colours, so a
              selected 84 sat darker than an unselected 100 beside it. Selection
              is shown on the rows, by surface. Colour here means score band and
              nothing else.
            */
            return (
              <span
                key={dimension.key}
                className="relative h-full overflow-hidden rounded-[3px] bg-ink/[0.07]"
                style={{ width: `${dimension.weight * 100}%` }}
              >
                <span
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-[3px]",
                    "transition-[width] duration-[620ms] ease-[var(--ease-out)] motion-reduce:transition-none",
                    dimension.assessed ? "bg-accent-fill" : "bg-ink/25",
                  )}
                  style={{
                    width: inView || reduced ? `${dimension.score}%` : "0%",
                    transitionDelay: reduced ? "0ms" : `${index * 45}ms`,
                  }}
                />
              </span>
            );
          })}
        </div>
        <div className="mb-5 mt-2 flex items-baseline justify-between gap-4">
          <p className="text-meta text-ink-subtle">
            Blue is what you earned · pale is what you missed · grey is what this job never asked about
          </p>
          <p className="text-meta text-ink-subtle">
            <span className="tabular">{pts(100 - score)}</span> points missed
          </p>
        </div>

        {/*
          Header and rows share one grid template, so the columns line up by
          construction. The first version padded the header by hand to clear the
          name column and was eight pixels out — which is exactly the failure a
          shared template makes impossible.

          The name column is 208px because the longest label the scorer can
          produce, "Education & certifications", measures 197px at the body
          size. At 152px it truncated to "Education & certif…", and a chart
          whose whole purpose was to name its dimensions cannot clip their
          names. Below `sm` the name takes a row of its own instead.
        */}
        <div className={cn(GRID, "hidden px-2 pb-2 sm:grid")}>
          <span />
          <span className="text-meta text-ink-subtle">
            score out of <span className="tabular">100</span>
          </span>
          <span className="text-right text-meta text-ink-subtle">score</span>
          <span className="text-right text-meta text-ink-subtle">points</span>
        </div>

        <div role="list" className="space-y-0.5">
          {dimensions.map((dimension, index) => {
            const tone = toneForScore(dimension.score);
            const isActive = dimension.key === selected;
            const p = points(dimension);

            return (
              <button
                key={dimension.key}
                type="button"
                role="listitem"
                onClick={() => setSelected(dimension.key)}
                aria-pressed={isActive}
                className={cn(
                  GRID,
                  "focus-ring w-full items-center rounded-lg px-2 py-2.5 text-left transition-colors",
                  isActive ? "bg-raised" : "hover:bg-raised/60",
                )}
              >
                <span className="col-span-3 min-w-0 sm:col-span-1">
                  <span
                    className={cn(
                      "block truncate text-caption sm:text-body",
                      isActive ? "font-semibold text-ink-strong" : "text-ink",
                    )}
                  >
                    {dimension.label}
                  </span>
                  {/*
                    An unassessed dimension is scored at the mean of the ones
                    that were, so it moves the total by nothing. It says so here,
                    in words, next to the thing it qualifies — the neutral fill
                    below is a second signal, never the only one.
                  */}
                  {!dimension.assessed ? (
                    <span className="mt-0.5 block text-meta text-ink-subtle">not asked about</span>
                  ) : null}
                </span>

                {/*
                  A common 0-100 scale, the same length on every row, because
                  the question this column answers is "how did each dimension
                  score" and that comparison only works against a shared ruler.
                  Weight lives in the summary bar above and in the "/ 30" beside
                  it; it is deliberately not encoded twice.
                */}
                <span className="flex min-w-0 items-center">
                  <span className="relative h-2 w-full overflow-hidden rounded-full bg-ink/[0.06]">
                    <span
                      className={cn(
                        "absolute inset-y-0 left-0 rounded-full",
                        "transition-[width] duration-[620ms] ease-[var(--ease-out)] motion-reduce:transition-none",
                        dimension.assessed ? "bg-accent-fill" : "bg-ink/25",
                      )}
                      style={{
                        width: inView || reduced ? `${Math.max(2, dimension.score)}%` : "0%",
                        transitionDelay: reduced ? "0ms" : `${index * 45}ms`,
                      }}
                    />
                  </span>
                </span>

                <span className="flex items-center justify-end gap-1.5">
                  {/*
                    The band, as a mark rather than a bar colour. Six pixels of
                    the semantic fill beside a neutral number is how Apple
                    annotates a value without turning the chart into one — and
                    the word is in the title for anyone who needs it spelled out.
                  */}
                  {dimension.assessed && tone !== "neutral" ? (
                    <span
                      aria-hidden
                      title={BAND_WORD[tone]}
                      className={cn("size-1.5 shrink-0 rounded-full", BAND_DOT[tone])}
                    />
                  ) : null}
                </span>
                <span
                  className={cn(
                    "tabular shrink-0 text-right text-body",
                    isActive ? "font-semibold text-ink-strong" : "text-ink-muted",
                  )}
                >
                  {pts(p.earned)}
                  <span className="text-caption text-ink-subtle"> of {pts(p.available)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/*
        The readout. One dimension explained at a time, in the layout.

        The new text **lifts** into place; it does not fade. Two versions of
        this were wrong before this one:

          - A bare swap, which reads as the page re-rendering rather than as one
            explanation replacing another.
          - An `AnimatePresence mode="wait"` cross-fade, which is the nicer of
            the two to look at and makes the *content* wait on the frame clock:
            the incoming text is held at `opacity: 0` until the outgoing exit
            animation completes, so anywhere frames are not composited the
            explanation never appears at all.

        Keyed remount plus a transform-only entrance has neither problem. React
        commits the new text immediately, motion animates it into place if it
        can, and if it cannot the reader sees the right explanation sitting four
        pixels low.
      */}
      <div className="bg-raised/70 px-5 py-6 sm:px-7">
        <motion.div
          key={active?.key}
          initial={reduced ? false : { y: 5 }}
          animate={{ y: 0 }}
          transition={{ duration: reduced ? 0 : DURATION.fast * 0.7, ease: EASE_OUT }}
        >
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="text-lead font-semibold text-ink-strong">{active?.label}</p>
            {active ? (
              <p className="text-caption text-ink-subtle">
                You earned <span className="tabular text-ink">{pts(points(active).earned)}</span> of
                the <span className="tabular text-ink">{pts(points(active).available)}</span> points
                this part is worth, so it cost you{" "}
                <span className="tabular text-ink">
                  {pts(points(active).available - points(active).earned)}
                </span>
              </p>
            ) : null}
            {active && !active.assessed ? (
              <span
                className="rounded-full bg-sunken px-1.5 py-0.5 text-meta text-ink-subtle"
                title="Not enough in the listing or your CV to assess this. It is scored at the average of the others and does not move your total."
              >
                not assessed
              </span>
            ) : null}
          </div>
          <p className="mt-2 max-w-2xl text-body leading-relaxed text-ink-muted">
            {active?.rationale}
          </p>
          {/*
            The working, from `ScoreBreakdown`.

            This was the only thing that table had which the chart did not, and
            it was two taps deep: open the appendix, then open the row. Here it
            is already open for whichever row is selected.
          */}
          {active?.detail.length ? (
            <ul className="mt-3 space-y-1.5">
              {active.detail.map((line) => (
                <li key={line} className="text-body leading-relaxed text-ink-muted">
                  {line}
                </li>
              ))}
            </ul>
          ) : null}
        </motion.div>
      </div>

      {/* The sum, stated plainly so the chart is auditable rather than decorative. */}
      <div className="flex items-center justify-between gap-4 bg-raised/50 px-5 py-3.5 sm:px-7">
        <p className="text-caption text-ink-subtle">
          {dimensions.length} parts, added together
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
