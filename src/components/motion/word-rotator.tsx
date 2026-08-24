"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A word that changes inside a headline.
 *
 * ## The mechanism
 *
 * Every word occupies the same grid cell, so the container never reflows and the
 * line above it cannot jump. `overflow: hidden` masks the cell.
 *
 * The words travel in **one direction**: the incoming word rises from below the
 * mask to the baseline, and the outgoing word keeps rising and leaves through
 * the top. An earlier version parked every inactive word *below* the line, which
 * meant the outgoing word faded in place while the incoming one arrived on top
 * of it — two words legible in the same cell at once, which is exactly the
 * smeared look this is supposed to avoid. Direction is what makes it read as one
 * word being replaced rather than two words crossfading.
 *
 * ## Why it is honest here
 *
 * The words are the dimensions the scoring engine actually measures. This is the
 * one place a rotator earns its keep: a real list of capabilities read aloud one
 * at a time, not decoration.
 *
 * Degrades correctly. Without JavaScript the first word renders and stays; under
 * `prefers-reduced-motion` the rotation never starts. The full list is in the
 * accessibility tree either way, so nothing is announced as flickering text.
 */
export function WordRotator({
  words,
  interval = 2400,
  className,
}: {
  words: string[];
  /** Milliseconds each word holds. */
  interval?: number;
  className?: string;
}) {
  const [index, setIndex] = React.useState(0);
  const [previous, setPrevious] = React.useState<number | null>(null);
  const [enabled, setEnabled] = React.useState(false);

  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setEnabled(true);
    const id = window.setInterval(() => {
      setIndex((i) => {
        setPrevious(i);
        return (i + 1) % words.length;
      });
    }, interval);
    return () => window.clearInterval(id);
  }, [words.length, interval]);

  return (
    <span
      className={cn(
        // `block`, not inline: the rotator owns its own line. Inline, it was
        // sized to the widest word and dragged the words before it onto a
        // separate line — "on" stranded by itself above a 444px slot.
        "relative block overflow-hidden [grid-template-areas:'w']",
        "grid",
        className,
      )}
    >
      {/* The full list, for screen readers and for no-JS. */}
      <span className="sr-only">{words.join(", ")}</span>

      {words.map((word, i) => {
        const active = enabled ? i === index : i === 0;
        const leaving = enabled && i === previous && i !== index;
        return (
          <span
            key={word}
            aria-hidden="true"
            className={cn(
              "[grid-area:w] whitespace-nowrap motion-reduce:!transition-none",
              "transition-[opacity,transform]",
              active
                ? "translate-y-0 opacity-100"
                : leaving
                  ? // Out through the top. Faster than the entrance, so the cell
                    // is clear before the next word reaches the baseline.
                    "-translate-y-[0.85em] opacity-0"
                  : "translate-y-[0.85em] opacity-0",
            )}
            style={{
              transitionDuration: leaving ? "var(--dur-base)" : "var(--dur-slow)",
              transitionTimingFunction: "var(--ease-out)",
            }}
          >
            {word}
          </span>
        );
      })}
    </span>
  );
}
