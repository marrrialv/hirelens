"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { AnimatedNumber } from "@/components/motion/animated-number";
import type { DimensionScore } from "@/lib/types";
import { BAND_LABEL, type ScoreBand } from "@/lib/types";
import { ArrowRight, Building2, Check, FileText, ListChecks, MessageSquareText, PenLine, Sigma, Sparkles, TrendingDown, UserRound } from "lucide-react";
import { AppCard } from "@/components/ui/app-card";
import { cn } from "@/lib/utils";

/**
 * The answer, and then where it came from.
 *
 * ## The one sentence rule
 *
 * A person opening this has one question and it is not "what are the seven
 * weighted dimensions". So the block is: the number, what it is called, and
 * **one sentence naming the single thing most responsible for it**. That last
 * part is the difference between a score and an answer — "Possible stretch" is
 * a label, "the listing asks for six years and your CV shows four" is an
 * answer.
 *
 * Everything else on the page is elaboration on that sentence.
 *
 * ## The contribution strip
 *
 * Seven dimensions as one row of proportional bars, ordered by how much each
 * *lost*. It answers "why is it that score" in a glance and without prose,
 * because the shape carries it: three tall dark bars and four short ones is a
 * different story from seven medium ones, and you read that difference in about
 * a second.
 *
 * This replaces a seven-row table of weighted arithmetic. The table was
 * correct, auditable and unreadable, and it is still available — folded into
 * "How this score is calculated" at the bottom of the page, which is where an
 * appendix belongs.
 */
export function Answer({
  score,
  band,
  ceiling,
  headline,
  dimensions,
  percentile,
  actions,
}: {
  score: number;
  band: ScoreBand;
  ceiling: number;
  /** One sentence naming the biggest single cause. */
  headline: React.ReactNode;
  dimensions: DimensionScore[];
  percentile: number;
  actions?: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const gain = Math.max(0, ceiling - score);

  return (
    /*
      THE TOTAL BOX.

      A scorecard puts its total in a ruled box, and that box is the
      largest thing on the sheet — not because the number is dramatic but
      because it is the one figure everything else adds up to. The band
      is written under it the way a card prints the result in words
      beneath the figure, and the recoverable points sit in their own
      cell beside it in the red pen of a correction, because that is what
      they are: what this round left on the table.

      No ring, no donut, no arc. The promise of this product is that you
      can add the card up yourself, and an arc cannot be added up.
    */
    <section>
      <div className="flex flex-wrap items-stretch gap-px bg-line-heavy">
        <div className="flex items-baseline bg-canvas px-5 py-4 sm:px-7 sm:py-5">
          <AnimatedNumber
            value={score}
            duration={reduced ? 0 : 0.9}
            className="tabular text-figure-xl font-semibold leading-[0.85] tracking-[-0.04em] text-ink-strong"
          />
          <span className="tabular ml-2 text-h3 font-normal text-print">/100</span>
        </div>

        {gain > 0 ? (
          <div className="flex flex-col justify-end bg-canvas px-5 py-4 sm:px-6 sm:py-5">
            <p className="tabular text-h2 font-semibold leading-none text-negative">+{gain}</p>
            <p className="microlabel mt-2 text-print">Left on the table</p>
          </div>
        ) : null}
      </div>

      <h1 className="mt-5 text-h2 font-semibold tracking-[-0.022em] text-ink-strong">
        {BAND_LABEL[band]}
      </h1>
      <p className="mt-2.5 max-w-[52ch] text-lead leading-relaxed text-ink-muted">
        {headline}
      </p>

      {actions ? <div className="mt-7 flex flex-wrap gap-2">{actions}</div> : null}

      <Contribution dimensions={dimensions} percentile={percentile} reduced={Boolean(reduced)} />
    </section>
  );
}

/**
 * Where the points went, as one row.
 *
 * Each column is a dimension. Height is what it scored; the pale remainder
 * above it is what it did not. Ordered by the size of that remainder, so the
 * leftmost column is the dimension costing the most — the eye reads left first
 * and the ordering means left is the answer.
 *
 * The bars are grey rather than red. They are a *measurement*, and colouring
 * every shortfall red turns a chart into an alarm — the three findings below
 * are where the alarm belongs, and they earn it by being specific.
 */
function Contribution({
  dimensions,
  percentile,
  reduced,
}: {
  dimensions: DimensionScore[];
  percentile: number;
  reduced: boolean;
}) {
  const ordered = React.useMemo(
    () => [...dimensions].sort((a, b) => a.score - b.score),
    [dimensions],
  );

  return (
    <figure className="mt-14">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="text-caption text-ink-subtle">Where the points went</span>
        <span className="text-caption text-ink-subtle">
          You meet{" "}
          <span className="tabular text-ink-strong">{percentile}%</span> of what
          this job asks for
        </span>
      </figcaption>

      <div
        className="mt-5 flex items-end gap-1.5 sm:gap-2"
        role="img"
        aria-label={ordered
          .map((d) => `${d.label} ${Math.round(d.score)} out of 100`)
          .join(", ")}
      >
        {ordered.map((dimension, i) => (
          <div key={dimension.key} className="flex min-w-0 flex-1 flex-col items-center">
            <div className="relative h-24 w-full overflow-hidden rounded-md bg-sunken/70">
              <motion.div
                className="absolute inset-x-0 bottom-0 rounded-md bg-ink-strong"
                initial={reduced ? false : { height: 0 }}
                animate={{ height: `${Math.max(3, dimension.score)}%` }}
                transition={{
                  duration: DURATION.deliberate,
                  ease: EASE_OUT,
                  delay: reduced ? 0 : 0.08 + i * 0.045,
                }}
              />
            </div>
            <p
              className="mt-2.5 w-full truncate text-center text-meta text-ink-subtle"
              title={dimension.label}
            >
              {dimension.label}
            </p>
            <p className="tabular mt-0.5 text-center text-meta text-ink-muted">
              {Math.round(dimension.score)}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-5 max-w-[52ch] text-caption leading-relaxed text-ink-subtle">
        Each part is scored out of 100 on its own, then counted according to
        how much this job leans on it. All of it is worked out from the job
        itself — we have no information about anyone else who applied.
      </p>
    </figure>
  );
}

/**
 * A section opening: a quiet label and generous air above it.
 *
 * There is no rule and no card. On a page with four of these, the space is what
 * separates them — a heading with 96px above it is unambiguously a new section,
 * and it costs no ink.
 */
/**
 * A section of the report is a card now — see `AppCard`. Tinted when it
 * answers a question, white when it lists things; the rows inside are tiles
 * either way. `mt-5` between cards rather than the 96px of air that used
 * to separate headings, because the cards separate themselves.
 */
export function Section({
  title,
  aside,
  icon,
  description,
  collapsible,
  defaultOpen,
  children,
  className,
}: {
  title: string;
  aside?: React.ReactNode;
  /** Evidence rather than answer: render the body closed. */
  collapsible?: boolean;
  defaultOpen?: boolean;
  /**
   * A name, not a component: this module is a client component and its
   * callers are server components, and a component is a function, which
   * cannot cross that boundary as a prop.
   */
  icon?: SectionIcon;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AppCard
      icon={icon ? SECTION_ICONS[icon] : undefined}
      title={title}
      note={aside}
      description={description}
      collapsible={collapsible}
      defaultOpen={defaultOpen}
      className={cn("mt-5", className)}
    >
      {children}
    </AppCard>
  );
}

const SECTION_ICONS = {
  sigma: Sigma,
  list: ListChecks,
  check: Check,
  down: TrendingDown,
  next: ArrowRight,
  pen: PenLine,
  chat: MessageSquareText,
  building: Building2,
  sparkles: Sparkles,
  user: UserRound,
  file: FileText,
} as const;
export type SectionIcon = keyof typeof SECTION_ICONS;
