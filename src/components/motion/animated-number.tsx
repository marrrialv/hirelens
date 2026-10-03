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
import { DURATION, EASE_OUT, SPRING } from "@/lib/motion";

/**
 * A number that counts up when it scrolls into view — and, after that, *moves*
 * when it changes.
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
 *
 * ## The change that matters: it retargets instead of restarting
 *
 * This component only ever knew how to do one thing — set itself to zero and
 * count to the value. So the projection on the impact plan, whose whole job is
 * to respond to a checkbox, was mounted as `<AnimatedNumber key={projected}>`:
 * a new key on every toggle, a fresh component, and therefore **62 → 0 → 66**
 * on every single tick. Four hundred milliseconds of a number that is not any
 * number the product believes, at the exact moment the reader is checking
 * whether the feature works.
 *
 * The fix is the first principle in Apple's *Designing Fluid Interfaces*:
 * animate from the **presentation value**, never from the target. The initial
 * count-up still happens once, because arriving from nothing is what an
 * entrance is. Every change after that starts from whatever is currently on
 * screen and springs to the new figure, so ticking three boxes quickly reads
 * as one number climbing rather than three resets racing each other.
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
  // Has the count-up already run? After it has, `value` changes are *changes*,
  // and a change starts from what is on screen.
  const counted = React.useRef(false);

  React.useEffect(() => setHydrated(true), []);

  React.useEffect(() => {
    if (!hydrated || reduced) return;
    if (!inView) return;

    /*
     * First arrival: 0 → value on the entrance curve.
     *
     * Everything after that: current → value on a critically damped spring,
     * with no `delay`. A delay is orientation for something appearing; on a
     * value responding to a click it is just latency, and the spring already
     * carries whatever velocity the previous retarget left behind — so three
     * fast toggles read as one continuous climb instead of three restarts.
     */
    const first = !counted.current;
    if (first) {
      counted.current = true;
      motionValue.set(0);
      setArmed(true);
    }

    const controls = animate(
      motionValue,
      value,
      first ? { duration, delay, ease: EASE_OUT } : SPRING,
    );

    /*
     * The watchdog, and it protects the most important number in the product.
     *
     * `animate()` advances on `requestAnimationFrame`. Where frames are not
     * being composited — a background tab, an offscreen frame, a screenshot or
     * print pipeline — rAF never fires, so the count stops wherever it happened
     * to be and stays there. This component's own promise is that it never
     * shows a figure the engine did not produce, and mid-count it is doing
     * exactly that: observed rendering **8/100** on an analysis whose real
     * score is 64. A 14-pixel offset frozen mid-reveal is invisible; a wrong
     * score is a lie.
     *
     * `setTimeout` is not frame-driven, so it fires in precisely the conditions
     * the animation cannot. If the animation completed normally this assignment
     * is a no-op that sets the value it already holds; if it stalled, the
     * number lands on the truth. Generous slack, because a late correction
     * costs nothing and an early one would cut a running count short.
     */
    const settleMs = first ? (delay + duration) * 1000 + 400 : 1200;
    const watchdog = window.setTimeout(() => motionValue.set(value), settleMs);

    return () => {
      controls.stop();
      window.clearTimeout(watchdog);
    };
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
