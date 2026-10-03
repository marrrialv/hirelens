"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotionSafe } from "@/components/motion/scene";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { cn } from "@/lib/utils";

/**
 * Three switches and a score that follows them.
 *
 * The card's claim is "fix it in one tap", so the card has to be tappable:
 * each switch applies one priced edit and the total springs from wherever it
 * was to the new sum. The prices are the worked example's — the same three
 * edits the fix scene applies by scrolling — and the sum is arithmetic on
 * them, so the number can never be one the engine did not produce.
 *
 * The switch is the iOS one: a 51×31 track, a knob that slides on a spring
 * and stretches a touch while it travels. `layout` on the knob does the
 * slide; the track only changes colour.
 */

const BASE = 61.3;

const FIXES: { id: string; label: string; points: number }[] = [
  { id: "looker", label: "Name Looker in the tools line", points: 6.2 },
  { id: "cfo", label: "Put the CFO deck in the summary", points: 3.8 },
  { id: "managers", label: "Add the 14 account managers", points: 2.4 },
];

export function FixCard() {
  const reduced = useReducedMotionSafe();
  const [on, setOn] = React.useState<string[]>([]);
  const total = FIXES.filter((fix) => on.includes(fix.id)).reduce((sum, fix) => sum + fix.points, 0);
  const score = Math.round((BASE + total) * 10) / 10;

  return (
    <div className="mt-6 flex flex-1 flex-col">
      <ul className="grid gap-2">
        {FIXES.map((fix) => {
          const checked = on.includes(fix.id);
          return (
            <li key={fix.id}>
              <button
                type="button"
                role="switch"
                aria-checked={checked}
                onClick={() => setOn((prev) => (checked ? prev.filter((id) => id !== fix.id) : [...prev, fix.id]))}
                className={cn(
                  "focus-ring flex w-full items-center gap-3 rounded-xl bg-surface px-3.5 py-2.5 text-left shadow-card ring-1 transition-[box-shadow] duration-[var(--dur-fast)]",
                  checked ? "ring-positive/30" : "ring-ink/[0.04]",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "relative flex h-[26px] w-[44px] shrink-0 items-center rounded-pill p-[3px] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-snap)]",
                    checked ? "bg-positive-fill" : "bg-ink/16",
                  )}
                >
                  <motion.span
                    layout={!reduced}
                    transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
                    className={cn("block size-5 rounded-full bg-white shadow-[0_2px_5px_hsl(240_3%_12%/0.25)]", checked && "ml-auto")}
                  />
                </span>
                <span className="min-w-0 flex-1 text-caption font-medium leading-snug text-ink-strong">{fix.label}</span>
                <span className={cn("tabular shrink-0 text-caption font-semibold", checked ? "text-positive" : "text-ink-subtle")}>
                  +{fix.points.toFixed(1)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto flex items-end justify-between pt-6">
        <div>
          <p className="microlabel text-tint-lime-ink/90">Estimated score</p>
          <p className="tabular display-lg mt-1 text-h1 leading-none text-tint-lime-ink" aria-live="polite">
            <AnimatedNumber value={score} format={(v) => (Math.round(v * 10) / 10).toFixed(1)} />
            <span className="text-h3 opacity-60">/100</span>
          </p>
        </div>
        <p className={cn("tabular text-body font-semibold transition-opacity", total > 0 ? "text-positive" : "text-tint-lime-ink/50")}>
          {total > 0 ? `+${total.toFixed(1)}` : "Flip one"}
        </p>
      </div>
    </div>
  );
}
