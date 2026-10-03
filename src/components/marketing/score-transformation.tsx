"use client";

import * as React from "react";
import {
  AnimatePresence,
  motion,
  type MotionValue,
  useMotionValue,
  useMotionValueEvent,
} from "motion/react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { useReducedMotionSafe } from "@/components/motion/scene";
import { Check, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The score improving as fixes are applied.
 *
 * Interactive rather than a loop: the sequence plays once on entry, and after
 * that the user drives it by toggling individual recommendations. That matters
 * because the point being demonstrated is that *these specific changes* produce
 * *this specific movement* — and letting someone switch one off and watch the
 * line drop makes the causal claim in a way an autoplaying animation cannot.
 *
 * The path is drawn from the applied set rather than keyframed, so the chart
 * and the number can never disagree.
 */

const BASE = 72;

const FIXES = [
  {
    id: "quantify",
    label: "Put a number on the result",
    detail: "“Improved performance” → the actual figure, before and after",
    delta: 4,
  },
  {
    id: "aws",
    label: "Show the AWS work in a role",
    detail: "Move it from the skills list into the role that used it",
    delta: 3,
  },
  {
    id: "design",
    label: "Name a design decision you owned",
    detail: "Name the architecture decision you owned, and the alternative",
    delta: 5,
  },
];

const TOTAL = FIXES.reduce((sum, fix) => sum + fix.delta, 0);

/*
 * Where in a scroll-driven scene each fix switches on, and where the reader
 * takes over. Below HANDOVER the scroll position owns the applied set —
 * scrolling back unapplies — and above it the toggles are the reader's.
 */
const DRIVE_RANGE: [number, number] = [0.15, 0.75];
const HANDOVER = 0.9;

export function ScoreTransformation({
  driven,
}: {
  /**
   * A scene's 0→1 progress. When given, scroll plays the sequence instead of
   * a timer, and the reader can toggle only once they have scrolled through
   * it. Without it the component plays once on entry as before.
   */
  driven?: MotionValue<number>;
} = {}) {
  const reduced = useReducedMotionSafe();
  const [ref, inView] = useInViewOnce<HTMLDivElement>();
  /*
   * State starts empty on server and client alike. Under reduced motion the
   * resolved set is *shown* instead — derived, not stored — until the reader
   * touches a toggle, at which point their edits start from the resolved set.
   * Storing `reduced ? all : []` as the initial state rendered 84 on the
   * client against the server's 72, and React threw the tree away.
   */
  const [applied, setApplied] = React.useState<string[]>([]);
  const [touched, setTouched] = React.useState(false);
  const shown = reduced && !touched ? FIXES.map((f) => f.id) : applied;
  const [autoplayed, setAutoplayed] = React.useState(Boolean(driven));

  // Play the sequence once, then hand control over.
  React.useEffect(() => {
    if (!inView || autoplayed || reduced) return;
    setAutoplayed(true);
    const timers = FIXES.map((fix, index) =>
      setTimeout(() => setApplied((current) => [...current, fix.id]), 650 + index * 750),
    );
    return () => timers.forEach(clearTimeout);
  }, [inView, autoplayed, reduced]);

  /*
   * Scroll as the player. The applied set is a pure function of progress until
   * the handover point, so the chart rewinds when the reader scrolls up and
   * every state between is reachable. The hook has to be called every render,
   * hence the idle fallback when nothing drives the component.
   */
  const idle = useMotionValue(1);
  /*
   * Whether the reader is past the handover point. Crossing into it applies
   * the whole set once — a reader who lands there in one jump (an anchor
   * link, a fast flick) never passed through the range that would have
   * applied them one by one — and after that the toggles are theirs until
   * they scroll back below it.
   */
  const handed = React.useRef(false);
  useMotionValueEvent(driven ?? idle, "change", (p) => {
    if (!driven) return;
    let next: string[];
    if (p >= HANDOVER) {
      if (handed.current) return;
      handed.current = true;
      next = FIXES.map((f) => f.id);
    } else {
      handed.current = false;
      const n = FIXES.length;
      const count = Math.max(
        0,
        Math.min(n, Math.floor(((p - DRIVE_RANGE[0]) / (DRIVE_RANGE[1] - DRIVE_RANGE[0])) * n + 1e-6)),
      );
      next = FIXES.slice(0, count).map((f) => f.id);
    }
    setApplied((current) =>
      current.length === next.length && current.every((id, i) => id === next[i]) ? current : next,
    );
  });

  const score = BASE + FIXES.filter((fix) => shown.includes(fix.id)).reduce(
    (sum, fix) => sum + fix.delta,
    0,
  );
  const percentile = 100 - Math.round((score - 40) * 1.35);

  // One point per applied step, so the line always matches the toggles.
  const points = React.useMemo(() => {
    const values = [BASE];
    for (const fix of FIXES) {
      const previous = values[values.length - 1];
      values.push(shown.includes(fix.id) ? previous + fix.delta : previous);
    }
    return values;
  }, [shown]);

  /*
   * Geometry, named once.
   *
   * The plot area is the whole viewBox now — the y-axis is HTML sitting beside
   * it, not text inside it. That is the point: a viewBox *scales its own
   * contents*, so a font size written in user units is only correct at one
   * container width. At 1280 this chart drew 800 units into 512px and an
   * 18-unit label landed at 11.5px; on a 375px phone the same label came out
   * at 5.9px. There is no value that satisfies both.
   *
   * Lines and dots want to scale. Text does not. So the text moved out.
   */
  const W = 800;
  const H = 200;
  const PAD_L = 8;
  const PAD_R = 16;
  const TOP = 24;
  const FLOOR = H - 26;

  const xAt = (index: number) =>
    PAD_L + (index / (points.length - 1)) * (W - PAD_L - PAD_R);
  const yAt = (value: number) =>
    FLOOR - ((value - BASE) / TOTAL) * (FLOOR - TOP);

  const path = points
    .map((value, index) => `${index === 0 ? "M" : "L"}${xAt(index)} ${yAt(value)}`)
    .join(" ");

  const area = `${path} L${W - PAD_R} ${FLOOR} L${PAD_L} ${FLOOR} Z`;

  return (
    <div ref={ref} className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-8">
      {/* The chart */}
      <div className="glass glass-deep flex flex-col justify-between rounded-2xl p-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Estimated score</p>
            {/* The digits swap on a vertical roll, like a departure board. The
                key on the score is what forces the exit — without it React
                mutates the text in place and the number just blinks. */}
            <p className="mt-2 flex items-baseline gap-2">
              <span className="relative flex h-[86px] items-baseline overflow-hidden">
                {/*
                  This one keeps its fade, and the reason is `initial={false}`.

                  With it, AnimatePresence does not animate the first mount — the
                  score renders at its resting state on load, visible, whatever
                  the compositor is doing. Only *subsequent* values roll, and a
                  new value only exists after the sequence below has run. So the
                  failure this file was audited for cannot reach the headline
                  figure: there is no frame in which the score is both changed
                  and invisible.
                */}
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={score}
                    initial={reduced ? false : { y: 34, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={reduced ? undefined : { y: -34, opacity: 0 }}
                    transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                    className={cn(
                      "tabular display-xl block text-display",
                      score > BASE ? "text-positive" : "text-ink-strong",
                    )}
                  >
                    {score}
                  </motion.span>
                </AnimatePresence>
              </span>
              <span className="tabular text-lead text-ink-subtle">/100</span>
            </p>
          </div>
          <div className="pb-3 text-right">
            <p className="eyebrow mb-1">Position</p>
            <p className="tabular text-lead font-semibold text-ink">Top {percentile}%</p>
            <AnimatePresence>
              {score > BASE ? (
                <motion.p
                  initial={reduced ? false : { y: -4 }}
                  animate={{ y: 0 }}
                  exit={{ opacity: 0 }}
                  className="tabular mt-1 inline-flex items-center gap-1 rounded-full bg-positive-fill/12 px-2.5 py-1 text-caption font-semibold text-positive"
                >
                  +{score - BASE} from {BASE}
                </motion.p>
              ) : null}
            </AnimatePresence>
          </div>
        </div>


        {/*
          The axis is HTML; the plot is SVG.

          Both are laid out by the same flex line, so the gutter box is exactly
          as tall as the chart and a percentage of its height maps onto the
          viewBox one-for-one — `TOP / H` is the ceiling, `FLOOR / H` is the
          dashed floor. The labels stay at `text-caption`, the same size as the
          captions underneath, at every width.
        */}
        <div className="mt-6 flex items-stretch gap-2.5">
          <div className="relative w-7 shrink-0" aria-hidden>
            {(
              [
                [BASE + TOTAL, TOP],
                [BASE, FLOOR],
              ] as const
            ).map(([value, y]) => (
              <span
                key={value}
                className="tabular absolute right-0 -translate-y-1/2 text-caption leading-none text-ink-subtle"
                style={{ top: `${(y / H) * 100}%` }}
              >
                {value}
              </span>
            ))}
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto min-w-0 flex-1"
            role="img"
            aria-label={
              score > BASE
                ? `Estimated score rising from ${BASE} to ${score} out of 100 as changes are applied.`
                : `Estimated score holding at ${BASE} out of 100, with no changes applied.`
            }
          >
            <defs>
              <linearGradient id="score-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(var(--positive))" stopOpacity="0.2" />
                <stop offset="100%" stopColor="hsl(var(--positive))" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Gridlines, evenly spaced between the ceiling and the floor. */}
            {[0, 0.25, 0.5, 0.75].map((t) => (
              <line
                key={t}
                x1={PAD_L}
                y1={TOP + t * (FLOOR - TOP)}
                x2={W - PAD_R}
                y2={TOP + t * (FLOOR - TOP)}
                stroke="hsl(var(--ink) / 0.07)"
                strokeWidth="1"
              />
            ))}

            {/*
              The baseline, held as a ghost. Without it the line has nothing to
              be better *than*, and the distance between the two is the entire
              point of the section.
            */}
            <line
              x1={PAD_L}
              y1={FLOOR}
              x2={W - PAD_R}
              y2={FLOOR}
              stroke="hsl(var(--ink) / 0.28)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />


            <motion.path
              d={area}
              fill="url(#score-fill)"
              initial={false}
              animate={{ d: area }}
              transition={{ duration: 0.5, ease: [0.4, 0, 0.6, 1] }}
            />
            <motion.path
              d={path}
              fill="none"
              stroke="hsl(var(--positive))"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={false}
              animate={{ d: path }}
              transition={{ duration: 0.5, ease: [0.4, 0, 0.6, 1] }}
            />

            {points.map((value, index) => {
              const isLast = index === points.length - 1;
              return (
                <motion.circle
                  key={index}
                  cx={xAt(index)}
                  /*
                   * `cy` is passed as a plain prop *and* animated.
                   *
                   * It was only ever inside `animate`, which motion applies on
                   * mount — so the server rendered four circles with no `cy` at
                   * all. SVG defaults that to 0, meaning every dot painted
                   * half-clipped against the top edge until hydration ran, while
                   * the line sat correctly at the baseline. Static first, then
                   * animated, so the markup is right before any JS executes.
                   */
                  cy={yAt(value)}
                  r={isLast ? 6 : 4.5}
                  fill={isLast ? "hsl(var(--positive))" : "hsl(var(--surface))"}
                  stroke="hsl(var(--positive))"
                  strokeWidth="2.5"
                  initial={false}
                  animate={{ cy: yAt(value) }}
                  transition={{ duration: 0.5, ease: [0.4, 0, 0.6, 1] }}
                />
              );
            })}
          </svg>
        </div>

        {/* Indented past the gutter so "Today" sits under the first point. */}
        <div className="mt-3 flex justify-between pl-[38px] text-caption text-ink-subtle">
          <span>Today</span>
          <span>After all three changes</span>
        </div>
      </div>

      {/* The controls */}
      <div>
        <ul className="space-y-3">
          {FIXES.map((fix, index) => {
            const on = shown.includes(fix.id);
            return (
              <motion.li
                key={fix.id}
                initial={reduced ? false : { x: 14 }}
                animate={inView || reduced ? { x: 0 } : {}}
                transition={{
                  duration: 0.5,
                  delay: reduced ? 0 : 0.2 + index * 0.08,
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setTouched(true);
                    setApplied(
                      shown.includes(fix.id)
                        ? shown.filter((id) => id !== fix.id)
                        : [...shown, fix.id],
                    );
                  }}
                  aria-pressed={on}
                  className={cn(
                    "focus-ring group flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition-all duration-300",
                    on
                      ? "border-positive/35 bg-positive-fill/[0.07]"
                      : "border-line bg-surface/60 hover:border-line-strong hover:bg-surface",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border transition-all duration-300",
                      on
                        ? "border-positive bg-positive-fill text-ink-inverted"
                        : "border-line-strong text-transparent group-hover:border-ink-subtle",
                    )}
                  >
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold text-ink-strong">
                      {fix.label}
                    </span>
                    <span className="mt-1 hidden text-caption leading-relaxed text-ink-muted sm:block">
                      {fix.detail}
                    </span>
                  </span>

                  <span
                    className={cn(
                      "tabular shrink-0 text-body font-semibold transition-colors duration-300",
                      on ? "text-positive" : "text-ink-subtle",
                    )}
                  >
                    +{fix.delta}
                  </span>
                </button>
              </motion.li>
            );
          })}
        </ul>

        <div className="mt-4 flex items-center justify-between gap-4">
          <p className="text-caption leading-relaxed text-ink-subtle">
            Tick any change to see what it is worth on its own.
          </p>
          <AnimatePresence>
            {shown.length ? (
              <motion.button
                type="button"
                onClick={() => {
                  setTouched(true);
                  setApplied([]);
                }}
                initial={{ scale: 0.9 }}
                animate={{ scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="focus-ring flex shrink-0 items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-caption text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
              >
                <RotateCcw className="size-3" />
                Reset
              </motion.button>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
