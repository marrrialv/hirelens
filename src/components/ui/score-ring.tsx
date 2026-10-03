import * as React from "react";
import { scoreTextClass } from "@/lib/scoring/tone";
import { cn } from "@/lib/utils";

/**
 * A score as a ring — the iOS Activity ring, for one number out of 100.
 *
 * Text alone makes a list of scores a column to read; a ring makes it a
 * row of shapes to compare at a glance, which is what a list of
 * applications is for. The stroke takes the score's tone (green, amber,
 * red) so the shape carries the verdict before the number is read. The
 * number sits inside, in the same tone.
 *
 * Pure SVG, no animation: rings that fill on scroll turn a list of eight
 * into eight loading spinners. The arc is drawn with a dash offset on a
 * circle of circumference 100, so \`score\` maps to the offset directly.
 */
export function ScoreRing({
  score,
  size = 44,
  stroke = 4,
  className,
  label,
}: {
  score: number;
  size?: number;
  stroke?: number;
  className?: string;
  /** Read out by assistive tech; defaults to "Score N out of 100". */
  label?: string;
}) {
  const r = 100 / (2 * Math.PI);
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tone = scoreTextClass(clamped);
  return (
    <span
      role="img"
      aria-label={label ?? `Score ${clamped} out of 100`}
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 40 40" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="20" cy="20" r={r} fill="none" stroke="currentColor" strokeWidth={stroke * (40 / size)} className="text-ink/[0.08]" />
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke * (40 / size)}
          strokeLinecap="round"
          strokeDasharray="100"
          strokeDashoffset={100 - clamped}
          className={tone}
        />
      </svg>
      <span className={cn("tabular relative font-semibold leading-none", tone)} style={{ fontSize: Math.round(size * 0.32) }}>
        {clamped}
      </span>
    </span>
  );
}
