"use client";

import * as React from "react";
import { useReducedMotion } from "motion/react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { cn } from "@/lib/utils";

/**
 * The scroll reveal. One implementation, in one place.
 *
 * There were two `Reveal` components exporting the same name — this one, and a
 * second in `analysis/`. Alongside them sat `RevealGroup`, `RevealItem`,
 * `HoverLift` and `RevealList`, none of which had a single call site. Four dead
 * exports and a duplicated primitive is how a motion vocabulary stops being a
 * vocabulary.
 *
 * The surviving implementation is the CSS one, and that is the important part
 * of this merge rather than an incidental detail of it. The previous version
 * here declared `initial="hidden"` with `whileInView="visible"`, which hands
 * ownership of opacity to the animation library: if the observer never fires —
 * a hidden tab, a suspended frame loop, a failed hydration — the content stays
 * at `opacity: 0` permanently. On a landing page with 41 of these, that is the
 * whole page.
 *
 * A CSS transition inverts the failure. The resting state is the *visible* one,
 * the transition merely animates toward it, and anything that goes wrong leaves
 * the reader looking at content rather than at nothing.
 */

type Direction = "up" | "none" | "scale";

const HIDDEN: Record<Direction, string> = {
  up: "translateY(14px)",
  none: "none",
  scale: "translateY(10px) scale(0.97)",
};

export function Reveal({
  children,
  className,
  direction = "up",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  direction?: Direction;
  /** Seconds, matching every existing call site. */
  delay?: number;
}) {
  const reduced = useReducedMotion();
  const [ref, inView] = useInViewOnce<HTMLDivElement>({ amount: 0.12 });
  const shown = reduced || inView;

  /*
   * Always a `div`. The `as` prop was polymorphic over four element types and
   * had zero call sites — its only lasting effect was making the ref type a
   * four-way intersection that nothing could satisfy.
   */
  return (
    <div
      ref={ref}
      data-reveal=""
      className={cn(className)}
      style={{
        opacity: shown ? 1 : 0,
        transform: shown ? "none" : HIDDEN[direction],
        transition: reduced
          ? "none"
          : `opacity 420ms var(--ease-out) ${delay}s, transform 420ms var(--ease-out) ${delay}s`,
      }}
    >
      {children}
    </div>
  );
}
