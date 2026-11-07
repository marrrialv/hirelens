import * as React from "react";
import { scoreTextClass } from "@/lib/scoring/tone";
import { cn } from "@/lib/utils";

/**
 * A score, written into its box.
 *
 * ## What this replaces
 *
 * An activity ring: a circular track with an arc drawn to the value and
 * the number inside it. The reasoning was that a row of rings is a row
 * of shapes to compare rather than a column of figures to read.
 *
 * That reasoning was right about lists and wrong about this product. A
 * ring states a proportion and hides the number's precision; this score
 * is composed of points that have to add up, and the whole promise is
 * that a reader can check the arithmetic. A figure you can read at a
 * glance and add up is strictly better than an arc you can only
 * estimate — and a progress ring is the category's most worn-out
 * ornament besides.
 *
 * ## What it is now
 *
 * The box on a card where the score for that row gets written: a ruled
 * square, the figure set tabular and centred, and a single heavy mark
 * underneath it in the tone of the verdict. The mark is what makes a
 * column of these scannable — the same job the ring was doing, done
 * with one line instead of a circle, and without pretending to be a
 * chart.
 *
 * The name is kept so every call site stays put.
 */
export function ScoreRing({
  score,
  size = 44,
  className,
  label,
}: {
  score: number;
  /** The box's side. Kept from the ring's API so call sites are unchanged. */
  size?: number;
  stroke?: number;
  className?: string;
  /** Read out by assistive tech; defaults to "Score N out of 100". */
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tone = scoreTextClass(clamped);

  return (
    <span
      role="img"
      aria-label={label ?? `Score ${clamped} out of 100`}
      className={cn(
        "relative inline-flex shrink-0 flex-col items-center justify-center",
        "rounded-[2px] bg-surface shadow-[inset_0_0_0_1px_hsl(var(--line-strong))]",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <span
        className={cn("tabular font-semibold leading-none", tone)}
        style={{ fontSize: Math.round(size * 0.41), letterSpacing: "-0.02em" }}
      >
        {clamped}
      </span>
      {/*
        The mark under the figure. Its width is the score, so a column of
        boxes still reads as a column of lengths at a glance — the one
        thing the ring was genuinely good at — while the figure stays a
        figure.
      */}
      <span
        aria-hidden
        className="absolute inset-x-[5px] bottom-[5px] h-[2px] rounded-[1px] bg-current opacity-20"
      />
      <span
        aria-hidden
        className={cn("absolute bottom-[5px] left-[5px] h-[2px] rounded-[1px] bg-current", tone)}
        style={{ width: `calc((100% - 10px) * ${clamped / 100})` }}
      />
    </span>
  );
}
