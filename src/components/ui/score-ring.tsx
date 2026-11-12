import * as React from "react";
import { MatchRing } from "@/components/ui/match-ring";

/**
 * A score as a ring — now one ring across the app.
 *
 * This drew its own ring: a thin grey track, an arc in the score's tone
 * and a bare number. The redesigned screens use `MatchRing`, which is
 * thicker, coloured green, amber or red and reads "72%". With both in use
 * a job showed one ring on My Applications and another on its own page,
 * and the same score looked like two different things. Every caller keeps
 * its props; it simply draws the one ring.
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
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  return (
    <MatchRing
      score={clamped}
      size={size}
      stroke={Math.max(4, stroke + 1)}
      className={className}
      label={label ?? `Score ${clamped} out of 100`}
    />
  );
}
