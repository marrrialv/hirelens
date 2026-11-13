"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { ArrowRight, Check } from "lucide-react";
import type { AnalysisResult } from "@/lib/types";
import { jobHeading } from "@/lib/types";
import { DIMENSIONS } from "@/lib/scoring/weights";
import { ScoreRing } from "@/components/ui/score-ring";
import { Tile, TileButton } from "@/components/desk/tile";
import { TINT, TINT_ORDER, tintFor, type TintName } from "@/components/desk/tints";
import { CompanyMark } from "@/components/ui/company-logo";
import type { CompanyLogo } from "@/lib/company-logo";
import { cn } from "@/lib/utils";

/**
 * Two or three jobs, side by side.
 *
 * The question is "which of these should I put my effort into?", which is
 * not "which score is highest": a 72 you can raise 11 points is a better
 * use of a week than an 81 that is already as good as it gets. So the
 * verdict weighs the score today against the room the suggested changes
 * leave, and says which way it came out.
 *
 * ## The jobs are the legend
 *
 * The picker is a set of tiles. A job you pick takes on its colour, and
 * every bar for it below is drawn in that same colour, so the tiles you
 * just tapped are the key to the chart and there is nothing else to look
 * up. If two picked jobs would share a colour, the later one takes the
 * next free one: two series in one colour is a chart that lies.
 */

const MAX_SELECTED = 3;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const headroomOf = (analysis: AnalysisResult) =>
  analysis.improvements.reduce((total, improvement) => total + improvement.delta, 0);

const nameOf = (analysis: AnalysisResult) => jobHeading(analysis.job.company, analysis.job.title);

function assignTints(chosen: AnalysisResult[]) {
  const used = new Set<TintName>();
  const map = new Map<string, TintName>();
  for (const analysis of chosen) {
    let tint = tintFor(nameOf(analysis).title);
    if (used.has(tint)) tint = TINT_ORDER.find((t) => !used.has(t)) ?? tint;
    used.add(tint);
    map.set(analysis.id, tint);
  }
  return map;
}

export function CompareBoard({
  analyses,
  logos,
}: {
  analyses: AnalysisResult[];
  /** Each analysis's company logo, looked up on the server; null when unknown. */
  logos: Record<string, CompanyLogo | null>;
}) {
  const reduced = useReducedMotion();
  const [selected, setSelected] = React.useState<string[]>(() =>
    analyses.slice(0, 2).map((analysis) => analysis.id),
  );

  const chosen = React.useMemo(
    () =>
      selected
        .map((id) => analyses.find((analysis) => analysis.id === id))
        .filter((analysis): analysis is AnalysisResult => Boolean(analysis)),
    [selected, analyses],
  );
  const tints = React.useMemo(() => assignTints(chosen), [chosen]);

  function toggle(id: string) {
    setSelected((current) => {
      if (current.includes(id)) {
        /* Never below one: an empty comparison has nothing to say. */
        return current.length === 1 ? current : current.filter((entry) => entry !== id);
      }
      if (current.length >= MAX_SELECTED) return [...current.slice(1), id];
      return [...current, id];
    });
  }

  return (
    <>
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-h3 font-semibold text-ink-strong">Pick two or three jobs</h2>
          <p className="text-caption text-ink-muted">
            {chosen.length} of {MAX_SELECTED} picked
          </p>
        </div>

        <ul className="stagger mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {analyses.map((analysis) => {
            const on = selected.includes(analysis.id);
            const tint = TINT[tints.get(analysis.id) ?? tintFor(nameOf(analysis).title)];
            const heading = nameOf(analysis);
            const headroom = headroomOf(analysis);
            return (
              <li key={analysis.id} className="min-w-0">
                <TileButton
                  pressed={on}
                  onClick={() => toggle(analysis.id)}
                  className={cn(
                    "h-full w-full p-4",
                    on ? cn(tint.tile, "shadow-float") : "bg-surface shadow-card",
                  )}
                >
                  {/* The selection outline: its own layer, so a hover
                      shadow can never replace it the way it replaces a ring. */}
                  <span
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute inset-0 z-[3] rounded-3xl border-2 transition-[border-color] duration-200",
                      on ? "border-accent" : "border-ink/[0.06]",
                    )}
                  />
                  <span
                    className={cn(
                      "relative z-[2] flex h-full flex-col",
                      on ? tint.ink : "text-ink-strong",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <CompanyMark
                        name={heading.title}
                        logo={logos[analysis.id] ?? null}
                        size={36}
                        className="hub-icon"
                      />
                      <span className="grid size-7 place-items-center">
                        <AnimatePresence initial={false}>
                          {on ? (
                            <motion.span
                              key="check"
                              className="grid size-7 place-items-center rounded-full bg-accent-fill text-on-accent shadow-float"
                              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6, rotate: -30 }}
                              animate={{ opacity: 1, scale: 1, rotate: 0 }}
                              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
                              transition={
                                reduced
                                  ? { duration: 0.12 }
                                  : { type: "spring", duration: 0.38, bounce: 0.3 }
                              }
                            >
                              <Check className="size-4" strokeWidth={2.75} aria-hidden />
                            </motion.span>
                          ) : null}
                        </AnimatePresence>
                      </span>
                    </span>

                    <span className="mt-4 block min-w-0">
                      <span className="block truncate text-lead font-semibold">{heading.title}</span>
                      <span className={cn("block truncate text-caption", !on && "text-ink-muted")}>
                        {heading.subtitle}
                      </span>
                    </span>

                    <span className="mt-auto flex items-end justify-between gap-2 pt-4">
                      <span className={cn("text-caption", !on && "text-ink-muted")}>
                        {headroom > 0 ? `${headroom} more within reach` : "Nothing left to add"}
                      </span>
                      <span className="shrink-0 rounded-full bg-surface p-1">
                        <ScoreRing score={analysis.score} size={44} />
                      </span>
                    </span>
                  </span>
                </TileButton>
              </li>
            );
          })}
        </ul>
      </section>

      <AnimatePresence initial={false} mode="wait">
        {chosen.length > 1 ? (
          <motion.div
            key={selected.join("|")}
            initial={reduced ? { opacity: 0 } : { opacity: 0, transform: "translateY(10px) scale(0.98)" }}
            animate={{ opacity: 1, transform: "translateY(0px) scale(1)" }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, transform: "translateY(-6px) scale(0.99)" }}
            transition={{ duration: 0.28, ease: EASE_OUT }}
            className="mt-8 sm:mt-10"
          >
            <Verdict analyses={chosen} />
          </motion.div>
        ) : (
          <motion.p
            key="one"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mt-8 rounded-3xl border-2 border-dashed border-line-strong bg-surface/50 p-6 text-center text-body text-ink-muted sm:mt-10"
          >
            Pick one more job to see which deserves your next hour.
          </motion.p>
        )}
      </AnimatePresence>

      {chosen.length > 1 ? (
        <Differences analyses={chosen} tints={tints} reduced={Boolean(reduced)} />
      ) : null}
    </>
  );
}

/**
 * Which one deserves the effort, as the blue tile the hub uses for your
 * next move — because that is what it is.
 */
function Verdict({ analyses }: { analyses: AnalysisResult[] }) {
  const ranked = [...analyses]
    .map((analysis) => {
      const headroom = headroomOf(analysis);
      return { analysis, headroom, potential: analysis.score + headroom };
    })
    .sort((a, b) => b.potential - a.potential);

  const best = ranked[0];
  const strongestNow = [...analyses].sort((a, b) => b.score - a.score)[0];
  const bestName = nameOf(best.analysis).title;

  const widest = DIMENSIONS.map((dimension) => {
    const values = analyses.map(
      (analysis) => analysis.dimensions.find((entry) => entry.key === dimension.key)?.score ?? 0,
    );
    return {
      label: dimension.label,
      spread: Math.round(Math.max(...values) - Math.min(...values)),
      weight: dimension.weight,
    };
  }).sort((a, b) => b.spread * b.weight - a.spread * a.weight)[0];

  /*
   * Every number in these sentences is one the tiles above also show, so
   * the claim has to hold against them. "The most room to grow" was said of
   * the winner even when another tile showed more — the winner wins on
   * score plus room, not on room alone, and the sentence now says which.
   */
  const roomiest = ranked
    .filter((entry) => entry.analysis.id !== best.analysis.id)
    .sort((a, b) => b.headroom - a.headroom)[0];

  let because: string;
  if (best.analysis.id !== strongestNow.id) {
    because = `${nameOf(strongestNow).title} scores highest today, but ${bestName} has more room to grow: about ${best.headroom} more points within reach, from ${best.analysis.score} now. If you only have time for one, this is the better bet.`;
  } else if (roomiest && roomiest.headroom > best.headroom) {
    because = `It scores highest today. ${nameOf(roomiest.analysis).title} has more room to grow, but even with every change it would reach about ${roomiest.potential}, against ${best.potential} for ${bestName}.`;
  } else if (best.headroom > 0) {
    because = `It scores highest today and has the most room to grow too: about ${best.headroom} more points within reach.`;
  } else {
    because = "It scores highest today, and none of the others could catch it with the changes on offer.";
  }

  return (
    <Tile
      href={`/analysis/${best.analysis.id}#improve`}
      className="bg-accent-fill p-6 text-on-accent shadow-float sm:p-8"
    >
      <span
        aria-hidden
        className="hub-glow float -right-10 -top-16 size-64 bg-[hsl(258_95%_70%/0.55)]"
      />
      <span
        aria-hidden
        className="hub-glow float -bottom-28 left-[62%] size-72 bg-[hsl(199_100%_62%/0.36)]"
      />
      <div className="relative z-[2] flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
        <div className="min-w-0 max-w-2xl">
          <p className="text-body font-medium">The verdict</p>
          <h2 className="mt-2 text-balance text-h3 font-semibold">
            Put your next hour into {bestName}
          </h2>
          <p className="mt-3 max-w-[56ch] text-body leading-relaxed">{because}</p>
          {widest && widest.spread >= 10 ? (
            <p className="mt-2 max-w-[56ch] text-body leading-relaxed">
              They differ most on {widest.label.toLowerCase()}: {widest.spread} points apart.
            </p>
          ) : null}
          <p className="mt-4 max-w-[56ch] text-caption leading-relaxed">
            &ldquo;Within reach&rdquo; adds up what the suggested changes could be worth. It is an
            estimate, not a promise of what a hiring team will decide.
          </p>
        </div>
        <span className="inline-flex h-11 shrink-0 items-center gap-2 rounded-pill bg-surface px-5 text-body font-semibold text-accent">
          Work on it
          <ArrowRight className="hub-arrow size-4" aria-hidden />
        </span>
      </div>
    </Tile>
  );
}

/**
 * The seven parts of the score, one row each, widest gap first — the rows
 * where the jobs genuinely differ are the reason anyone opens this. When
 * the picked jobs change, the rows re-sort by sliding into their new
 * places, and a new job's bars grow in beside the ones already there.
 */
function Differences({
  analyses,
  tints,
  reduced,
}: {
  analyses: AnalysisResult[];
  tints: Map<string, TintName>;
  reduced: boolean;
}) {
  const rows = analyses[0].dimensions
    .map((dimension) => {
      const values = analyses.map((analysis) => ({
        id: analysis.id,
        value: analysis.dimensions.find((entry) => entry.key === dimension.key)?.score ?? 0,
      }));
      const scores = values.map((v) => v.value);
      return {
        key: dimension.key,
        label: dimension.label,
        values,
        spread: Math.round(Math.max(...scores) - Math.min(...scores)),
      };
    })
    .sort((a, b) => b.spread - a.spread);

  return (
    <section className="mt-4 rounded-3xl bg-surface p-6 shadow-card ring-1 ring-ink/[0.05] sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="text-h3 font-semibold text-ink-strong">Where they differ</h2>
          <p className="mt-1 max-w-[52ch] text-body text-ink-muted">
            The same seven parts of the score, each out of 100 against what that job asks for.
            Biggest gap first.
          </p>
        </div>
        <ul className="flex flex-wrap gap-2">
          {analyses.map((analysis) => {
            const tint = TINT[tints.get(analysis.id) ?? "sky"];
            return (
              <li
                key={analysis.id}
                className={cn(
                  "flex max-w-[12rem] items-center gap-2 rounded-pill px-3 py-1.5 text-caption font-semibold",
                  tint.chip,
                )}
              >
                <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", tint.fill)} />
                <span className="truncate">{nameOf(analysis).title}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div
        role="img"
        aria-label={rows
          .map(
            (row) =>
              `${row.label}: ${row.values
                .map((v, i) => `${nameOf(analyses[i]).title} ${Math.round(v.value)}`)
                .join(", ")}`,
          )
          .join(". ")}
        className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-2"
      >
        {rows.map((row, rowIndex) => (
          <motion.div
            key={row.key}
            layout={reduced ? false : "position"}
            transition={{ type: "spring", duration: 0.5, bounce: 0.12 }}
            className="min-w-0"
          >
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-body font-medium text-ink-strong">{row.label}</p>
              {row.spread >= 15 ? (
                <span className="tabular shrink-0 rounded-pill bg-sunken px-2 py-0.5 text-caption text-ink-muted">
                  {row.spread} apart
                </span>
              ) : null}
            </div>
            <div className="mt-2.5 space-y-1.5">
              {row.values.map(({ id, value }, i) => {
                const tint = TINT[tints.get(id) ?? "sky"];
                return (
                  <div key={id} className="flex items-center gap-3">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-sunken">
                      {/* Slid in from the left inside a clipped track, so
                          the rounded end stays round the whole way. */}
                      <motion.div
                        className={cn("h-full rounded-full", tint.fill)}
                        initial={reduced ? false : { transform: "translateX(-100%)" }}
                        animate={{ transform: `translateX(${Math.max(1, value) - 100}%)` }}
                        transition={{
                          duration: reduced ? 0 : 0.6,
                          ease: EASE_OUT,
                          delay: reduced ? 0 : Math.min(rowIndex, 6) * 0.05 + i * 0.06,
                        }}
                      />
                    </div>
                    <span className="tabular w-7 shrink-0 text-right text-caption text-ink-muted">
                      {Math.round(value)}
                    </span>
                  </div>
                );
              })}
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
