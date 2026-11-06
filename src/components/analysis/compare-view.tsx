"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, ChartNoAxesColumn, Check, Columns2, Sparkles } from "lucide-react";
import type { AnalysisResult, DimensionKey } from "@/lib/types";
import { BAND_LABEL, jobHeading } from "@/lib/types";
import { DIMENSIONS } from "@/lib/scoring/weights";
import { Badge, Caveat } from "@/components/ui/primitives";
import { AppCard } from "@/components/ui/app-card";
import { Button } from "@/components/ui/button";
import { ComparisonChart } from "./comparison-chart";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { SCORE_BADGE, toneForScore } from "@/lib/scoring/tone";
import { cn, positionLabel } from "@/lib/utils";

/**
 * Side-by-side comparison.
 *
 * The question this answers is "which of these should I put my effort into?",
 * which is not the same as "which score is highest" — a 72 you can raise 11
 * points is a better use of a week than an 81 that is already maxed out. So the
 * verdict weighs both the current score and the headroom the improvements
 * model says is available.
 */

const MAX_SELECTED = 3;

export function CompareView({ analyses }: { analyses: AnalysisResult[] }) {
  const [selected, setSelected] = React.useState<string[]>(() =>
    analyses.slice(0, 2).map((analysis) => analysis.id),
  );
  const reduced = useReducedMotion();

  const chosen = React.useMemo(
    () =>
      selected
        .map((id) => analyses.find((analysis) => analysis.id === id))
        .filter((analysis): analysis is AnalysisResult => Boolean(analysis)),
    [selected, analyses],
  );

  function toggle(id: string) {
    setSelected((current) => {
      if (current.includes(id)) {
        // Never drop below one — an empty comparison has nothing to say.
        return current.length === 1 ? current : current.filter((entry) => entry !== id);
      }
      if (current.length >= MAX_SELECTED) return [...current.slice(1), id];
      return [...current, id];
    });
  }

  return (
    <div className="space-y-5">
      {/* Picker, and the headline cards it drives, on one white card. */}
      <AppCard icon={Columns2} title="Side by side" note={`Choose up to ${MAX_SELECTED}`}>
      <div>
        <div className="flex flex-wrap gap-2">
          {analyses.map((analysis) => {
            const active = selected.includes(analysis.id);
            return (
              <button
                key={analysis.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(analysis.id)}
                className={cn(
                  "focus-ring group flex items-center gap-2.5 rounded-full border px-3.5 py-2 text-body transition-colors",
                  active
                    ? "border-dark bg-dark text-ink-inverted"
                    : "border-line-strong bg-surface text-ink-muted hover:border-ink-subtle hover:text-ink-strong",
                )}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {active ? (
                    <motion.span
                      key="check"
                      /*
                        0.7, not 0. Nothing in the physical world arrives from
                        no size at all, and a tick that inflates from a point
                        reads as a sticker being applied rather than as a state
                        that just became true. Starting near full size makes it
                        an appearance instead of a growth.
                      */
                      initial={reduced ? false : { scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={reduced ? { opacity: 0 } : { scale: 0.7, opacity: 0 }}
                      transition={{ duration: DURATION.instant, ease: EASE_OUT }}
                    >
                      <Check className="size-3.5" strokeWidth={2.5} />
                    </motion.span>
                  ) : null}
                </AnimatePresence>
                <span className="font-semibold">{jobHeading(analysis.job.company, analysis.job.title).title}</span>
                <span className={cn("tabular", active ? "text-ink-inverted/70" : "text-ink-subtle")}>
                  {analysis.score}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Headline cards */}
      <motion.div layout={!reduced} className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {chosen.map((analysis, index) => {
            const headroom = analysis.improvements.reduce(
              (total, improvement) => total + improvement.delta,
              0,
            );
            return (
              <motion.div
                key={analysis.id}
                /* A grid item with a truncating line inside must be allowed
                   to shrink below that line, or it widens the phone. */
                className="min-w-0"
                layout={!reduced}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                transition={{ duration: DURATION.base, ease: EASE_OUT, delay: index * 0.04 }}
              >
                <div className="tile h-full p-6">
                  {/*
                    The verdict gets its own line, and never wraps.

                    It sat beside the title in a `justify-between` row, which
                    is right for a chip reading "Offer" and wrong for the two
                    band labels that are sentences: "Not a good match yet" and
                    "Probably too big a jump" broke across three lines inside
                    a pill about 90px wide, which reads as a rendering fault
                    rather than as a status. Three columns of these can be on
                    screen at once, so the column is narrow by design and the
                    pill cannot be given more room beside the title.

                    Under the title it has the whole card width, and
                    `whitespace-nowrap` means it keeps it.
                  */}
                  <div className="min-w-0">
                    <p className="display text-h3 text-ink-strong">
                      {jobHeading(analysis.job.company, analysis.job.title).title}
                    </p>
                    <p className="mt-0.5 truncate text-body text-ink-muted">
                      {jobHeading(analysis.job.company, analysis.job.title).subtitle}
                    </p>
                  </div>
                  <Badge
                    tone={SCORE_BADGE[toneForScore(analysis.score)]}
                    className="mt-3 whitespace-nowrap"
                  >
                    {BAND_LABEL[analysis.band]}
                  </Badge>

                  <div className="mt-5 flex items-baseline gap-2">
                    <AnimatedNumber
                      value={analysis.score}
                      className="tabular display text-figure-sm leading-none text-ink-strong"
                    />
                    <span className="tabular text-lead text-ink-subtle">/100</span>
                  </div>

                  <dl className="mt-5 space-y-3 pt-4 text-body">
                    <Row
                      label="Estimated position"
                      value={positionLabel(analysis.positioning.percentile)}
                    />
                    <Row
                      label="Requirements met"
                      value={`${analysis.skillRows.filter((row) => row.match === "strong").length}/${analysis.skillRows.length}`}
                    />
                    <Row
                      label="Room to gain"
                      value={headroom > 0 ? `+${headroom} available` : "Already maxed"}
                      emphasis={headroom >= 8}
                    />
                  </dl>

                  <Button asChild variant="outline" size="sm" className="mt-5 w-full">
                    <Link href={`/analysis/${analysis.id}`}>
                      Open analysis
                      <ArrowRight />
                    </Link>
                  </Button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </motion.div>
      </AppCard>

      {/* Verdict */}
      {chosen.length > 1 ? <Verdict analyses={chosen} /> : null}

      {/* Dimension chart */}
      <AppCard
        tint="lavender"
        icon={ChartNoAxesColumn}
        title="Where they differ"
        description="The same seven parts of the score, each one measured against what that job asks for."
      >
        <div className="tile p-6">
          <ComparisonChart analyses={chosen} />
        </div>
      </AppCard>
    </div>
  );
}

function Row({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  /*
   * Label above value, not label-against-value on one line.
   *
   * Three of these cards can be on screen at once, so each column is about
   * 240px. "Estimated position" and "Bottom quarter" do not fit on one line
   * together and "Requirements met" and "3/13" do — so one card wrapped its
   * first row and the next one did not, and the three stats stopped lining
   * up across the cards. A comparison whose rows are at different heights
   * in each column is not a comparison.
   *
   * Stacked, every row is exactly two lines whatever the words are, so the
   * cards stay in register and the eye can read straight across.
   */
  return (
    <div>
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd
        className={cn(
          "tabular mt-0.5 font-semibold",
          emphasis ? "text-positive" : "text-ink-strong",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/**
 * Which one deserves the effort.
 *
 * Deliberately not "which score is highest" — see the note at the top of this
 * file. The reasoning is stated in full so the reader can disagree with it.
 */
function Verdict({ analyses }: { analyses: AnalysisResult[] }) {
  const ranked = [...analyses]
    .map((analysis) => {
      const headroom = analysis.improvements.reduce(
        (total, improvement) => total + improvement.delta,
        0,
      );
      return { analysis, headroom, potential: analysis.score + headroom };
    })
    .sort((a, b) => b.potential - a.potential);

  const best = ranked[0];
  const strongestNow = [...analyses].sort((a, b) => b.score - a.score)[0];

  const biggestGap = DIMENSIONS.map((dimension) => {
    const values = analyses.map(
      (analysis) =>
        analysis.dimensions.find((entry) => entry.key === dimension.key)?.score ?? 0,
    );
    return {
      key: dimension.key as DimensionKey,
      label: dimension.label,
      spread: Math.max(...values) - Math.min(...values),
      weight: dimension.weight,
    };
  }).sort((a, b) => b.spread * b.weight - a.spread * a.weight)[0];

  return (
    <AppCard tint="lime" icon={Sparkles} title="The verdict">
      {/* No tile: the tint is already the surface — see the dashboard. */}
      <div className="space-y-2">
        <p className="text-lead leading-relaxed text-ink">
          {best.analysis.id === strongestNow.id ? (
            <>
              <span className="font-semibold text-ink-strong">
                {jobHeading(best.analysis.job.company, best.analysis.job.title).title}
              </span>{" "}
              is both your strongest application today and the one with the
              most headroom — that is where your next hour goes.
            </>
          ) : (
            <>
              <span className="font-semibold text-ink-strong">
                {strongestNow.job.company}
              </span>{" "}
              scores highest right now, but{" "}
              <span className="font-semibold text-ink-strong">
                {best.analysis.job.company}
              </span>{" "}
              has more room to move — {best.headroom} estimated points against{" "}
              {best.analysis.score} today. If you only have time for one, the
              second is the better investment.
            </>
          )}
        </p>

        {biggestGap && biggestGap.spread >= 10 ? (
          <p className="text-body leading-relaxed text-ink-muted">
            The widest meaningful difference is{" "}
            <span className="font-semibold text-ink">{biggestGap.label}</span> —{" "}
            {biggestGap.spread} points apart, at{" "}
            {Math.round(biggestGap.weight * 100)}% of the score.
          </p>
        ) : null}

        <Caveat>
Room to gain is the sum of the estimated improvements, not a guarantee. It
          describes what the scoring model thinks is reachable, not what a
          hiring team will decide.
        </Caveat>
      </div>
    </AppCard>
  );
}
