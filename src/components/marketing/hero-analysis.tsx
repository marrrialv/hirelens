"use client";

import * as React from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The hero product visual.
 *
 * Not a screenshot. This is the real interface rebuilt as a floating object:
 * a primary glass panel carrying the verdict, and pills orbiting it that break
 * its bounding box. Breaking the rectangle is what stops it reading as an image
 * of a dashboard and starts it reading as an application suspended in space.
 *
 * Two implementation notes, both learned the hard way:
 *
 *  1. **The count-up never re-renders React.** It writes through a MotionValue
 *     subscription straight to a DOM node. Driving it with `useState` re-runs
 *     this component ~90 times in a second and a half, and every child still
 *     inside its `delay` window gets its animation restarted on each pass — so
 *     everything past the first beat silently never appears.
 *
 *  2. **Every element animates on its own `initial`/`animate` pair.** Variant
 *     propagation through nested wrappers did not hold up here; a flat list of
 *     explicit delays is duller to read but it actually runs.
 */

const EASE = [0.16, 1, 0.3, 1] as const;

/** Reveal order, in seconds. One place to retime the whole sequence. */
const AT = {
  panel: 0.05,
  verdict: 0.2,
  bar: 0.5,
  columns: 0.95,
  skill: 1.05,
  recommendation: 1.5,
  pills: 1.75,
} as const;

const STRONG = ["Python", "AWS", "Backend systems"];
const ATTENTION = ["Kubernetes", "System design"];

export function HeroAnalysis() {
  const reduced = Boolean(useReducedMotion());

  const rise = (delay: number, distance = 12) =>
    reduced
      ? { initial: false as const, animate: {}, transition: { duration: 0 } }
      : {
          initial: { opacity: 0, y: distance },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.55, delay, ease: EASE },
        };

  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      {/* Glow behind, and a coloured pool beneath. Together they place the
          panel above the page rather than on it — without the panel itself
          picking up any tint. */}
      <div
        aria-hidden
        className="absolute -inset-10 -z-10 rounded-2xl opacity-80 blur-3xl"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 40%, hsl(var(--ambient-a) / 0.26), transparent 70%)",
        }}
      />
      <div className="under-glow" aria-hidden />

      <motion.div
        initial={reduced ? false : { opacity: 0, y: 26, scale: 0.965 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reduced ? 0 : 0.7, delay: reduced ? 0 : AT.panel, ease: EASE }}
        className="glass glass-deep rounded-2xl p-6 sm:p-8"
      >
        {/* Verdict */}
        <motion.div {...rise(AT.verdict)}>
          <p className="eyebrow">Application competitiveness</p>
          <div className="mt-3 flex items-end justify-between gap-4">
            <p className="flex items-baseline gap-1.5">
              <CountUp to={78} reduced={reduced} delay={AT.bar} />
              <span className="tabular text-lead text-ink-subtle">/100</span>
            </p>
            <div className="pb-3 text-right">
              <p className="text-body font-semibold text-positive">Strong candidate</p>
              <p className="mt-0.5 text-caption text-ink-muted">
                Top 24% of modelled candidates
              </p>
            </div>
          </div>

          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-ink/10">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-accent to-positive"
              initial={reduced ? false : { width: 0 }}
              animate={{ width: "78%" }}
              transition={{ duration: reduced ? 0 : 1.5, delay: reduced ? 0 : AT.bar, ease: EASE }}
            />
          </div>
        </motion.div>

        {/* Evidence */}
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <motion.div {...rise(AT.columns)}>
            <p className="eyebrow mb-2.5">Strong matches</p>
            <ul className="space-y-2">
              {STRONG.map((skill, index) => (
                <SkillLine
                  key={skill}
                  label={skill}
                  tone="strong"
                  reduced={reduced}
                  delay={AT.skill + index * 0.08}
                />
              ))}
            </ul>
          </motion.div>

          <motion.div {...rise(AT.columns + 0.08)}>
            <p className="eyebrow mb-2.5">Needs attention</p>
            <ul className="space-y-2">
              {ATTENTION.map((skill, index) => (
                <SkillLine
                  key={skill}
                  label={skill}
                  tone="attention"
                  reduced={reduced}
                  delay={AT.skill + 0.24 + index * 0.08}
                />
              ))}
            </ul>
          </motion.div>
        </div>

        {/* Recommendation, last */}
        <motion.div
          {...rise(AT.recommendation)}
          className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-accent/25 bg-accent/[0.07] p-4"
        >
          <div className="min-w-0">
            <p className="eyebrow mb-1 text-accent">Highest impact improvement</p>
            <p className="truncate text-body font-semibold text-ink-strong">
              Add measurable impact to your current role
            </p>
          </div>
          <span className="tabular shrink-0 rounded-full bg-positive/12 px-3 py-1.5 text-body font-semibold text-positive">
            +7 pts
          </span>
        </motion.div>
      </motion.div>

      {/* Orbiting pills */}
      <FloatPill
        className="-left-4 top-[18%] sm:-left-14"
        reduced={reduced}
        delay={AT.pills}
      >
        <span className="tabular font-semibold text-ink-strong">Top 24%</span>
        of modelled
      </FloatPill>

      <FloatPill
        className="-right-3 top-[4%] sm:-right-10"
        reduced={reduced}
        delay={AT.pills + 0.14}
      >
        <span className="tabular font-semibold text-positive">+7 pts</span>
        after 1 edit
      </FloatPill>

      <FloatPill
        className="-right-2 bottom-[14%] sm:-right-16"
        reduced={reduced}
        delay={AT.pills + 0.28}
      >
        {/* Static. "Interview zone" is a threshold on a chart, not an event. */}
        <span className="inline-flex size-2 rounded-full bg-positive" />
        Interview zone
      </FloatPill>
    </div>
  );
}

/**
 * The score, counted up without a single React render.
 *
 * The server renders the final value, so the number is correct with JavaScript
 * disabled and for anything reading the DOM.
 */
function CountUp({
  to,
  reduced,
  delay,
}: {
  to: number;
  reduced: boolean;
  delay: number;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const value = useMotionValue(0);

  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduced) {
      node.textContent = String(to);
      return;
    }

    node.textContent = "0";
    const unsubscribe = value.on("change", (latest) => {
      node.textContent = String(Math.round(latest));
    });
    const controls = animate(value, to, { duration: 1.5, delay, ease: EASE });

    return () => {
      controls.stop();
      unsubscribe();
    };
  }, [reduced, to, delay, value]);

  return (
    <span
      ref={ref}
      className="tabular display-xl text-display text-ink-strong"
    >
      {to}
    </span>
  );
}

function SkillLine({
  label,
  tone,
  reduced,
  delay,
}: {
  label: string;
  tone: "strong" | "attention";
  reduced: boolean;
  delay: number;
}) {
  const Icon = tone === "strong" ? Check : Minus;
  return (
    <motion.li
      className="flex items-center gap-2.5 text-body text-ink"
      initial={reduced ? false : { opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: reduced ? 0 : 0.45, delay: reduced ? 0 : delay, ease: EASE }}
    >
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full",
          tone === "strong" ? "bg-positive/14 text-positive" : "bg-caution/14 text-caution",
        )}
      >
        <Icon className="size-3" strokeWidth={3} />
      </span>
      {label}
    </motion.li>
  );
}

/**
 * A pill annotating the hero chart.
 *
 * It arrives — that entrance is causality, the label appearing on the thing it
 * labels — and then it stops. It used to bob on a 6-second loop forever, three
 * of them, at staggered speeds, over the product's first screen. Nothing was
 * being communicated by the bobbing; it was there to make the hero feel
 * animated, which is the definition of motion for its own sake.
 *
 * The `drift` prop is gone rather than left unused, so nothing can quietly pass
 * one again.
 */
function FloatPill({
  children,
  className,
  reduced,
  delay,
}: {
  children: React.ReactNode;
  className?: string;
  reduced: boolean;
  delay: number;
}) {
  return (
    <motion.div
      className={cn("absolute z-10 hidden sm:block", className)}
      initial={reduced ? false : { opacity: 0, scale: 0.85, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.5, delay: reduced ? 0 : delay, ease: EASE }}
    >
      <div className="glass flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-caption text-ink-muted">
        {children}
      </div>
    </motion.div>
  );
}
