"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { cn } from "@/lib/utils";

/**
 * Background lighting.
 *
 * Two blurred colour washes and, optionally, a faint grid. Both live behind
 * everything and never touch text — every foreground colour on this page still
 * resolves against its own opaque surface, so contrast is unaffected by
 * whatever is happening back here.
 *
 * The washes used to drift on a 24-second loop. The argument for it was that at
 * that speed the page reads as alive without anything appearing to move — but
 * "alive" is not one of the things motion is here to communicate. It carried no
 * state, no progress, no causality and no feedback; it was movement running
 * forever behind the reader because it was possible. Two full-viewport blurred
 * layers animating for the entire session is also the most expensive thing on
 * the page, paid for nothing.
 *
 * The lighting stays. Only the loop is gone.
 */
export function Ambient({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div className="ambient" />
    </div>
  );
}

/** A number that counts up once, when it comes into view. */
export function StatCounter({
  value,
  suffix = "",
  prefix = "",
  decimals = 0,
  label,
  caption,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  label: string;
  caption?: string;
}) {
    const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();
  const [shown, setShown] = React.useState(reduced ? value : 0);

  React.useEffect(() => {
    if (!inView || reduced) return;
    const start = performance.now();
    const duration = 1400;
    let frame = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Same ease-out curve as every other reveal on the page.
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(value * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduced, value]);

  return (
    <div ref={ref}>
      <p className="tabular display-lg text-display text-ink-strong">
        {prefix}
        {shown.toLocaleString(undefined, {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })}
        {suffix}
      </p>
      <p className="mt-2 text-body font-semibold text-ink">{label}</p>
      {caption ? (
        <p className="mt-1 text-caption leading-relaxed text-ink-subtle">{caption}</p>
      ) : null}
    </div>
  );
}
