"use client";

import * as React from "react";
import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { ArrowUpRight } from "lucide-react";
import { EASE_OUT, SPRING } from "@/lib/motion";

/**
 * The one moment the product can prove it worked.
 *
 * A re-analysis of the same listing after the CV changed is the only clean
 * before-and-after this product is able to make — same rubric, same job, a
 * different CV. Everywhere else, a higher number might just mean an easier
 * listing.
 *
 * It was rendered as a sentence: *"Your Stripe application went from 58 to
 * 66."* Accurate, and the weakest possible form for it. The reader has to parse
 * two numerals out of a line of prose and do the subtraction themselves, and
 * the thing that actually happened — a number the reader **caused** to move —
 * is described rather than shown.
 *
 * So the figure travels. It renders at the old score, waits until it is on
 * screen, and springs to the new one; the gain arrives after it lands, because
 * a delta that is already on screen while the number is still climbing tells
 * you the answer before the animation has finished saying it.
 *
 * ## What keeps this honest rather than triumphal
 *
 * - **It only ever runs once**, on a signal that only exists when there really
 *   were two analyses of one listing. There is no version of this that fires on
 *   a first analysis.
 * - **No bounce.** The spring is critically damped. Overshoot would put the
 *   score momentarily above a number the engine never produced, which on the
 *   one figure this product is judged by is not a stylistic choice.
 * - **The sentence is still the accessible truth.** The animated figures are
 *   `aria-hidden`; the caller keeps rendering the full headline to screen
 *   readers, and with reduced motion or before hydration the final number is
 *   simply there.
 */
export function ScoreRise({
  from,
  to,
  className,
}: {
  from: number;
  to: number;
  className?: string;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const inView = useInView(ref, { once: true, amount: 0.8 });
  const [hydrated, setHydrated] = React.useState(false);
  const [landed, setLanded] = React.useState(false);

  const value = useMotionValue(from);
  const text = useTransform(value, (latest) => String(Math.round(latest)));

  React.useEffect(() => setHydrated(true), []);

  React.useEffect(() => {
    if (!hydrated || reduced || !inView) return;

    /*
     * A beat before it moves.
     *
     * Without it the number is already climbing while the row is still
     * arriving, and the two motions read as one blur. 260ms is long enough to
     * register the starting figure as a starting figure — which is the whole
     * point of showing it — and short enough not to feel like a wait.
     */
    const controls = animate(value, to, { ...SPRING, delay: 0.26 });
    controls.then(() => setLanded(true));

    /*
     * Same watchdog as `AnimatedNumber`, for the same reason: the spring runs
     * on `requestAnimationFrame`, and where frames are not composited it stops
     * partway and leaves a figure on screen that is neither the old score nor
     * the new one. `setTimeout` is not frame-driven, so it lands the number and
     * the gain badge on the truth regardless.
     */
    const watchdog = window.setTimeout(() => {
      value.set(to);
      setLanded(true);
    }, 1400);

    return () => {
      controls.stop();
      window.clearTimeout(watchdog);
    };
  }, [hydrated, reduced, inView, to, value]);

  const delta = to - from;

  return (
    <span ref={ref} className={className}>
      <span className="sr-only">
        {from} to {to}, up {delta}
      </span>

      <span aria-hidden className="flex items-baseline gap-2.5">
        {/*
          The old score stays on screen, dimmed. A before-and-after with the
          "before" removed is just an "after" — the previous figure is half the
          information, and keeping it visible is what makes the movement legible
          as a distance travelled rather than as a counter warming up.
        */}
        <span className="tabular text-h3 font-normal leading-none text-ink-subtle line-through decoration-ink-subtle/40 decoration-1">
          {from}
        </span>

        <span className="tabular display text-h1 leading-none text-ink-strong">
          {hydrated && !reduced ? <motion.span>{text}</motion.span> : to}
        </span>

        {/*
          The gain, after the number lands.

          `landed` rather than a fixed delay, so it is tied to the spring
          actually settling instead of to a guess about when it will.
        */}
        <motion.span
          className="inline-flex items-center gap-0.5 rounded-pill bg-positive-soft px-2 py-0.5 text-caption text-positive"
          initial={reduced ? false : { opacity: 0, y: 4 }}
          animate={landed || reduced || !hydrated ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.28, ease: EASE_OUT }}
        >
          <ArrowUpRight className="size-3" strokeWidth={2.5} />
          <span className="tabular">{delta}</span>
        </motion.span>
      </span>
    </span>
  );
}
