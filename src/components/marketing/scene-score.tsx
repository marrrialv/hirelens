"use client";

import * as React from "react";
import { motion, useMotionTemplate, useTransform } from "motion/react";
import { Check, Minus, X } from "lucide-react";
import { LiveNumber, useSceneProgress, useSceneStep } from "@/components/motion/scene";
import { cn } from "@/lib/utils";

/**
 * The score, built in front of the reader.
 *
 * The hero used to show a finished panel — 78/100, three ticks, two dashes,
 * a recommendation — and the reader had to take the number on trust. This
 * scene earns it instead. As they scroll, the engine reads the listing's
 * requirements one at a time; each one resolves to the line in the CV that
 * answers it (or to the absence of one), and the number climbs by what that
 * line is worth. The bar and the number are the same MotionValue, so they
 * cannot disagree, and the whole thing rewinds when the reader scrolls up.
 *
 * ## Why the number moves *between* steps
 *
 * A number that jumps 0 → 22 → 40 reads as a slideshow. One that counts
 * continuously while the next requirement is being read reads as work being
 * done. The progress→score map is piecewise linear through the cumulative
 * totals at each step boundary, so the digits are always moving toward the
 * next resolution and land exactly on it.
 *
 * ## The arithmetic is honest
 *
 * A hundred points are available across the five requirements, weighted by
 * how much the listing leans on each. A requirement evidenced inside a dated
 * role earns its whole share; one that only appears in a skills list earns
 * part of it; one the CV never addresses earns nothing — and the row says
 * "0 of 14", because a line that reads "Not found · +8" is the kind of thing
 * that costs a product like this its credibility. Earned sums to the 78 the
 * rest of the page uses; available sums to 100.
 *
 * Worked example, labelled as one on the stage.
 */

type Outcome = "evidenced" | "claimed" | "missing";

interface Requirement {
  skill: string;
  outcome: Outcome;
  /** This requirement's share of the 100. */
  available: number;
  /** What the CV earned of it. */
  earned: number;
  quote: string | null;
  where: string;
}

const REQUIREMENTS: Requirement[] = [
  {
    skill: "Python",
    outcome: "evidenced",
    available: 24,
    earned: 24,
    quote: "Rebuilt the payments service in Python, cutting response time from 840ms to 120ms",
    where: "Senior Backend Engineer · bullet 1",
  },
  {
    skill: "AWS",
    outcome: "evidenced",
    available: 20,
    earned: 20,
    quote: "Ran the service across four AWS regions, with the infrastructure written in Terraform",
    where: "Senior Backend Engineer · bullet 2",
  },
  {
    skill: "Backend systems",
    outcome: "evidenced",
    available: 22,
    earned: 22,
    quote: "Owned the payment-matching pipeline handling 2.4M events a day",
    where: "Senior Backend Engineer · bullet 3",
  },
  {
    skill: "Kubernetes",
    outcome: "claimed",
    available: 20,
    earned: 12,
    quote: null,
    where: "Skills section only — no role mentions it",
  },
  {
    skill: "System design",
    outcome: "missing",
    available: 14,
    earned: 0,
    quote: null,
    where: "Nothing in the CV addresses this",
  },
];

const FINAL = REQUIREMENTS.reduce((sum, r) => sum + r.earned, 0);

/* The steps occupy the middle of the scene; the ends are holds. */
const RANGE: [number, number] = [0.12, 0.82];

const OUTCOME = {
  evidenced: { icon: Check, ring: "bg-positive-fill/14 text-positive", word: "Proven in a job" },
  claimed: { icon: Minus, ring: "bg-caution-fill/14 text-caution", word: "Claimed, not shown" },
  missing: { icon: X, ring: "bg-negative-fill/14 text-negative", word: "Not found" },
} as const;

export function SceneScore() {
  const progress = useSceneProgress();
  const step = useSceneStep(REQUIREMENTS.length, RANGE);

  /* Piecewise-linear score: cumulative totals at each step boundary. */
  const { inputs, outputs } = React.useMemo(() => {
    const n = REQUIREMENTS.length;
    const inputs = [0, ...REQUIREMENTS.map((_, i) => RANGE[0] + ((i + 1) / n) * (RANGE[1] - RANGE[0]))];
    const outputs = [0];
    for (const r of REQUIREMENTS) outputs.push(outputs[outputs.length - 1] + r.earned);
    inputs[0] = RANGE[0];
    return { inputs, outputs };
  }, []);
  const score = useTransform(progress, inputs, outputs, { clamp: true });
  const fill = useTransform(score, (v) => v / 100);
  const barTransform = useMotionTemplate`scaleX(${fill})`;

  /* The verdict is only legible once the last requirement has resolved. */
  const verdictOpacity = useTransform(progress, [RANGE[1], RANGE[1] + 0.06], [0, 1], { clamp: true });
  const verdictY = useTransform(progress, [RANGE[1], RANGE[1] + 0.06], [6, 0], { clamp: true });
  const verdictTransform = useMotionTemplate`translateY(${verdictY}px)`;

  const done = step >= REQUIREMENTS.length;

  return (
    <div className="container flex flex-1 flex-col [justify-content:safe_center] pt-24 pb-10 sm:pt-28 sm:pb-12">
      <div className="mx-auto w-full max-w-5xl">
        <p className="eyebrow mb-3">Application X-Ray</p>
        <h2 className="display-lg text-balance text-h1 text-ink-strong [@media(min-height:860px)]:text-section">
          Every point has a line behind it.{" "}
          {/* The second sentence is the heading's fourth line on a phone,
              where the stage has no fourth line to give. */}
          <span className="hidden text-ink-subtle sm:inline">
            The score is built from your CV, one requirement at a time.
          </span>
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:mt-10 sm:gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
          {/* The number. `self-start`: the panel is as tall as its contents,
              not as tall as the list beside it. */}
          <div className="glass glass-deep self-start rounded-2xl p-4 sm:p-8">
            <p className="eyebrow">How well you match this job</p>
            {/* On a phone the number and the verdict share a row and the bar
                runs under both; from `sm` the panel is the column it was. */}
            <div className="mt-2 flex items-end justify-between gap-4 sm:mt-3 sm:block">
              <p className="flex items-baseline gap-1.5">
                <LiveNumber
                  value={score}
                  resolved={FINAL}
                  className="tabular display-xl text-hero text-ink-strong sm:text-display"
                />
                <span className="tabular text-lead text-ink-subtle">/100</span>
              </p>

              <div className="mt-4 hidden h-1.5 overflow-hidden rounded-full bg-ink/10 sm:block">
                <motion.div
                  className="h-full w-full origin-left rounded-full bg-accent-fill"
                  style={{ transform: barTransform }}
                />
              </div>

              <motion.div
                className="pb-1 text-right sm:mt-5 sm:pb-0 sm:text-left"
                style={{ opacity: verdictOpacity, transform: verdictTransform }}
                aria-hidden={!done}
              >
                <p className="text-body font-semibold text-positive">Strong candidate</p>
                <p className="mt-0.5 text-caption text-ink-muted">
                  You meet 76% of what this job asks for
                </p>
              </motion.div>
            </div>

            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink/10 sm:hidden">
              <motion.div
                className="h-full w-full origin-left rounded-full bg-accent-fill"
                style={{ transform: barTransform }}
              />
            </div>

            <p className="mt-4 hidden text-meta text-ink-subtle sm:mt-6 sm:block">
              An example. A real analysis quotes your own CV.
            </p>
          </div>

          {/* The requirements, resolving. */}
          <ol className="flex flex-col gap-2">
            {REQUIREMENTS.map((r, i) => (
              <RequirementRow key={r.skill} requirement={r} state={i < step ? "resolved" : i === step ? "reading" : "pending"} />
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

/**
 * One requirement. Three states, all styled by data attribute so a change is a
 * CSS transition — the reader can scrub across a boundary ten times a second
 * and it retargets instead of restarting.
 *
 * `pending` shows the skill only, quiet, so the reader can see what is left
 * to read. `reading` is the row the engine is on. `resolved` has its outcome
 * and its line.
 */
function RequirementRow({
  requirement: r,
  state,
}: {
  requirement: Requirement;
  state: "pending" | "reading" | "resolved";
}) {
  const o = OUTCOME[r.outcome];
  const Icon = o.icon;
  const resolved = state === "resolved";

  return (
    <li
      data-state={state}
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 rounded-xl px-4 py-2.5 transition-[opacity,transform,background-color] duration-[var(--dur-base)] ease-[var(--ease-out)] sm:px-5 sm:py-3",
        resolved ? "bg-surface shadow-[0_1px_0_hsl(var(--line)/0.6)]" : "bg-transparent",
        state === "pending" && "opacity-45",
        state === "reading" && "opacity-100",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full transition-[background-color,color,transform] duration-[var(--dur-base)] ease-[var(--ease-out)]",
          resolved ? o.ring : "bg-ink/8 text-transparent",
          state === "reading" && "bg-accent-fill/14",
        )}
        aria-hidden
      >
        {resolved ? (
          <Icon className="size-3" strokeWidth={3} />
        ) : state === "reading" ? (
          <span className="size-1.5 rounded-full bg-accent-fill" />
        ) : null}
      </span>

      <span className="min-w-0">
        <span className="flex items-baseline gap-2">
          <span className={cn("text-body font-semibold", resolved ? "text-ink-strong" : "text-ink")}>
            {r.skill}
          </span>
          <span
            className={cn(
              "text-caption transition-opacity duration-[var(--dur-base)]",
              resolved ? "opacity-100" : "opacity-0",
              r.outcome === "evidenced" ? "text-positive" : r.outcome === "claimed" ? "text-caution" : "text-negative",
            )}
          >
            {o.word}
          </span>
        </span>
        {/* The line is the evidence, and on a phone five of them do not fit
            the pinned stage with the number — the outcome word stands in for
            it there. Full quote from `sm` up. */}
        <span
          className={cn(
            "mt-0.5 hidden text-caption leading-relaxed transition-[opacity,transform] duration-[var(--dur-base)] ease-[var(--ease-out)] sm:block",
            resolved ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
          )}
          aria-hidden={!resolved}
        >
          {r.quote ? (
            <>
              <span className="text-ink-muted">&ldquo;{r.quote}&rdquo;</span>
              <span className="text-ink-subtle"> — {r.where}</span>
            </>
          ) : (
            <span className="text-ink-subtle">{r.where}</span>
          )}
        </span>
      </span>

      {/* Earned, and — where it is not the whole share — out of what. */}
      <span
        className={cn(
          "pt-0.5 text-right transition-opacity duration-[var(--dur-base)]",
          resolved ? "opacity-100" : "opacity-0",
        )}
        aria-hidden={!resolved}
      >
        <span
          className={cn(
            "tabular block text-body font-semibold",
            r.outcome === "evidenced" ? "text-positive" : r.outcome === "claimed" ? "text-caution" : "text-negative",
          )}
        >
          {r.earned ? `+${r.earned}` : "0"}
        </span>
        {r.earned < r.available ? (
          <span className="tabular block text-meta text-ink-subtle">of {r.available}</span>
        ) : null}
      </span>
    </li>
  );
}
