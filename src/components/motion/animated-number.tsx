"use client";

import * as React from "react";
import {
  animate,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
  motion,
} from "motion/react";
import { DURATION, EASE_OUT } from "@/lib/motion";

/**
 * A number that counts up when it scrolls into view.
 *
 * Two constraints make this honest rather than gimmicky:
 *
 *  1. The **true value is rendered on the server** and sits in the DOM as text.
 *     The animation only takes over after hydration, so a reader without
 *     JavaScript — or a screen reader, or a scraper — always sees the real
 *     figure, never a zero.
 *  2. With reduced motion, it never animates at all.
 *
 * A score is the single most load-bearing number in this product; showing the
 * wrong one for even half a second is not a tradeoff worth making for polish.
 */
export function AnimatedNumber({
  value,
  duration = DURATION.deliberate,
  delay = 0,
  className,
  format = (v: number) => String(Math.round(v)),
}: {
  value: number;
  duration?: number;
  delay?: number;
  className?: string;
  format?: (value: number) => string;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [hydrated, setHydrated] = React.useState(false);
  // Only once the count-up has actually been armed does the motion value take
  // over the visible text. Without this, a card that never reaches the in-view
  // threshold — below the fold on a page the reader never scrolls — sits at
  // zero forever, which is the one thing this component promises never to do.
  const [armed, setArmed] = React.useState(false);

  const motionValue = useMotionValue(0);
  const text = useTransform(motionValue, (latest) => format(latest));

  React.useEffect(() => setHydrated(true), []);

  React.useEffect(() => {
    if (!hydrated || reduced) return;
    if (!inView) return;
    motionValue.set(0);
    setArmed(true);
    const controls = animate(motionValue, value, {
      duration,
      delay,
      ease: EASE_OUT,
    });
    return () => controls.stop();
  }, [hydrated, inView, reduced, value, duration, delay, motionValue]);

  // Server render, reduced motion, and anything not yet counting: the plain,
  // correct number.
  if (!hydrated || reduced || !armed) {
    return (
      <span ref={ref} className={className}>
        {format(value)}
      </span>
    );
  }

  return (
    <span ref={ref} className={className}>
      <motion.span aria-hidden>{text}</motion.span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}

/**
 * A bar that grows to its value once visible. Purely decorative — the number
 * beside it always carries the meaning — so it is safe to animate freely.
 */
export function AnimatedBar({
  value,
  className,
  barClassName,
  delay = 0,
  label,
}: {
  value: number;
  className?: string;
  barClassName?: string;
  delay?: number;
  label?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const inView = useInView(ref, { once: true, amount: 0.5 });

  return (
    <div
      ref={ref}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <motion.div
        className={barClassName}
        initial={{ width: reduced ? `${value}%` : 0 }}
        animate={{ width: inView || reduced ? `${value}%` : 0 }}
        transition={{ duration: DURATION.deliberate, ease: EASE_OUT, delay }}
      />
    </div>
  );
}
