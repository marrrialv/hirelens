"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { Check } from "lucide-react";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { EASE_IN_OUT, EASE_OUT } from "@/lib/motion";
import { InsetGroup } from "./inset-list";
import type { Finding } from "@/lib/analysis/findings";
import { cn, formatPoints } from "@/lib/utils";

/**
 * What you would gain, and what it would cost you to get it.
 *
 * ## Why this is a separate section from the findings list
 *
 * It is the same findings in a different order, and the difference between the
 * two orders is the whole point. "What is costing you" ranks by damage:
 * required first, then points. This ranks by **points per minute** — and the
 * two lists disagree, sharply and usefully.
 *
 * The most damaging finding on a real analysis is often a degree the candidate
 * does not have, worth eleven points and impossible to fix tonight. Three rows
 * down sits a ten-minute rewrite worth four. A page that only ranks by damage
 * sends someone to bed feeling hopeless about the first one; this section is
 * the answer to *so what do I actually do now*.
 *
 * ## The projection is honest about being a projection
 *
 * Selecting rows moves a modelled number, and the caption says the word
 * "modelled" every time it is shown. The ceiling is capped at 100 and at the
 * engine's own total, because summing deltas that were each computed against
 * the current score overstates the result — three fixes worth four points each
 * do not reliably make twelve.
 *
 * Nothing here is a claim about whether the application succeeds.
 */
export function ImpactPlan({
  findings,
  score,
  ceiling,
}: {
  /** Already ordered by points per minute. */
  findings: Finding[];
  score: number;
  ceiling: number;
}) {
  const reduced = useReducedMotion();

  /*
   * The three cheapest wins start selected.
   *
   * An empty selection makes the reader do setup work before the section says
   * anything, and the projected figure sits at their current score — which
   * looks like the feature is broken. Starting with a real, defensible
   * selection means the section answers its own question on arrival.
   */
  const [chosen, setChosen] = React.useState<Set<string>>(
    () => new Set(findings.slice(0, 3).map((f) => f.id)),
  );

  if (!findings.length) return null;

  const selected = findings.filter((f) => chosen.has(f.id));
  const gained = Math.round(selected.reduce((total, f) => total + f.points, 0));
  const minutes = selected.reduce((total, f) => total + (f.minutes ?? 30), 0);
  const projected = Math.min(ceiling, score + gained);

  const toggle = (id: string) =>
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-4">
      {/*
        The projection, above the list that drives it.

        Cause below effect is the wrong way round for a control panel and the
        right way round here: the number is the reason to read the list, so it
        has to be visible before the reader decides whether to.
      */}
      <div className="rounded-xl bg-surface px-5 py-6 sm:px-7 sm:py-7">
        <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
          <div>
            <p className="text-caption text-ink-subtle">Estimated after these changes</p>
            <p className="mt-2 flex items-baseline">
              {/*
                No `key`.

                It was `key={projected}`, which remounts the counter on every
                toggle — so the one number on this page whose entire job is to
                respond to the checkbox beside it went 62 → 0 → 66 each time,
                and spent most of that showing a figure the product does not
                believe. `AnimatedNumber` now retargets from whatever is on
                screen, which is what makes ticking three rows read as one
                value climbing.
              */}
              <AnimatedNumber
                value={projected}
                duration={reduced ? 0 : 0.42}
                className="tabular display text-figure text-ink-strong"
              />
              <span className="tabular ml-1 text-h3 font-normal text-ink-subtle">
                /100
              </span>
            </p>
          </div>

          <div className="mb-2 flex items-baseline gap-8">
            <Metric
              value={gained > 0 ? `+${gained}` : "0"}
              label="points"
              tone={gained > 0 ? "positive" : "muted"}
            />
            <Metric
              value={minutes >= 60 ? `${Math.round((minutes / 60) * 10) / 10}h` : `${minutes}m`}
              label="of work"
            />
            <Metric
              value={String(selected.length)}
              label={selected.length === 1 ? "change" : "changes"}
            />
          </div>
        </div>

        {/* From here to there, drawn once. */}
        <div className="mt-7">
          <div className="relative h-1.5 overflow-hidden rounded-full bg-sunken">
            <motion.span
              aria-hidden
              className="absolute inset-y-0 left-0 rounded-full bg-ink/[0.16]"
              animate={{ width: `${projected}%` }}
              transition={
                reduced ? { duration: 0 } : { duration: 0.42, ease: EASE_IN_OUT }
              }
            />
            <span
              aria-hidden
              className="absolute inset-y-0 left-0 rounded-full bg-ink-strong"
              style={{ width: `${score}%` }}
            />
          </div>
          <div className="mt-2.5 flex justify-between text-caption text-ink-subtle">
            <span>
              Now <span className="tabular text-ink-strong">{score}</span>
            </span>
            <span>
              Ceiling <span className="tabular text-ink-strong">{ceiling}</span>
            </span>
          </div>
        </div>
      </div>

      <InsetGroup
        label="Ordered by what each is worth per minute"
        footnote="Every figure is an estimate from the scoring engine against this job. It is an estimate of how competitive the application becomes, never a prediction of the outcome."
      >
        {findings.map((finding, i) => {
          const on = chosen.has(finding.id);
          return (
            <div key={finding.id} className={cn(i > 0 && "border-t border-line/70")}>
              <button
                type="button"
                onClick={() => toggle(finding.id)}
                aria-pressed={on}
                className={cn(
                  "focus-ring flex w-full items-start gap-3.5 px-4 py-3.5 text-left sm:px-5",
                  "transition-colors duration-[var(--dur-react)] ease-[var(--ease-out)]",
                  "hover:bg-raised active:bg-sunken/60",
                )}
              >
                {/*
                  A checkbox, drawn rather than native — a native one cannot
                  take the tick animation, and this control is the only thing
                  on the page a reader actually operates.
                */}
                <span
                  aria-hidden
                  className={cn(
                    "mt-[2px] grid size-[18px] shrink-0 place-items-center rounded-[6px] border transition-colors duration-[var(--dur-react)] ease-[var(--ease-out)]",
                    on
                      ? "border-ink-strong bg-ink-strong"
                      : "border-line-strong bg-surface",
                  )}
                >
                  {on ? (
                    <motion.span
                      initial={reduced ? false : { scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.16, ease: EASE_OUT }}
                      className="flex"
                    >
                      <Check className="size-3 text-ink-inverted" strokeWidth={3} />
                    </motion.span>
                  ) : null}
                </span>

                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block text-body transition-colors duration-[var(--dur-react)]",
                      on ? "text-ink-strong" : "text-ink-muted",
                    )}
                  >
                    {finding.title}
                  </span>
                  <span className="mt-1 block max-w-2xl text-caption leading-relaxed text-ink-subtle">
                    {finding.fix}
                  </span>
                </span>

                <span className="mt-[1px] shrink-0 text-right">
                  <span className="tabular block text-body text-ink-strong">
                    +{formatPoints(finding.points)}
                  </span>
                  {finding.minutes ? (
                    <span className="tabular mt-0.5 block text-caption text-ink-subtle">
                      {finding.minutes}m
                    </span>
                  ) : null}
                </span>
              </button>
            </div>
          );
        })}
      </InsetGroup>
    </div>
  );
}

function Metric({
  value,
  label,
  tone = "muted",
}: {
  value: string;
  label: string;
  tone?: "positive" | "muted";
}) {
  return (
    <span className="block">
      <span
        className={cn(
          "tabular block text-h3 font-normal",
          tone === "positive" ? "text-positive" : "text-ink-strong",
        )}
      >
        {value}
      </span>
      <span className="mt-1 block text-caption text-ink-subtle">{label}</span>
    </span>
  );
}
