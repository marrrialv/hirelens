"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { KpiStrip, Panel, Panels, PositionTrack } from "./panels";
import type { AnalysisSignals, FindingsSummary } from "@/lib/analysis/findings";
import { BAND_LABEL, type DimensionScore, type ScoreBand } from "@/lib/types";

/**
 * Beat one: **where you stand.** Nothing else.
 *
 * ## What this used to be, and why it was too much
 *
 * One component carrying the score, a four-figure KPI strip, and then four
 * half-width panels in two rows: where the points went, where this sits,
 * claimed versus demonstrated, and what the listing weighs. Six blocks before
 * the reader reached a single finding.
 *
 * Two of those six were saying things the page said again later, in better
 * form:
 *
 *   - **"Where the points went"** was a `RankedBars` list of the seven
 *     dimensions. The same seven dimensions are the subject of the section
 *     immediately below, drawn as a chart where *width is weight* — which
 *     encodes the one thing the ranked list could not. The list was the worse
 *     of two answers to the same question, printed first.
 *   - **"Recoverable +5"** and **"Time to get there 40m"** were two of the four
 *     KPIs. Both are restated, live and to the minute, by the impact plan
 *     further down — where they are attached to the checkboxes that change
 *     them. A static copy above the fold is a number the reader cannot act on
 *     and will meet again.
 *
 * So this beat now answers exactly one question and hands off. The score, the
 * band, one sentence, the two figures that qualify the score itself, and where
 * that score sits against the role. `signals.emphasis` and the claim/evidence
 * split moved to the beats that explain and diagnose; they were never
 * orientation.
 */
export function VerdictPanels({
  score,
  band,
  ceiling,
  headline,
  percentile,
  thresholdPercentile,
  summary,
  signals,
  actions,
}: {
  score: number;
  band: ScoreBand;
  ceiling: number;
  headline: React.ReactNode;
  /** Retained for call-site compatibility; the composition chart owns these now. */
  dimensions?: DimensionScore[];
  percentile: number;
  thresholdPercentile: number | null;
  summary: FindingsSummary;
  signals: AnalysisSignals;
  actions?: React.ReactNode;
}) {
  const reduced = useReducedMotion();

  return (
    <div>
      {/* The answer. Alone. */}
      <div className="grid grid-cols-1 items-end gap-x-12 gap-y-8 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div>
          <p className="flex items-baseline">
            <AnimatedNumber
              value={score}
              duration={reduced ? 0 : 0.9}
              className="tabular display text-figure-lg text-ink-strong"
            />
            <span className="tabular ml-1.5 text-h2 font-normal text-ink-subtle">
              /100
            </span>
          </p>
          <h1 className="display mt-5 text-h2 text-ink-strong">{BAND_LABEL[band]}</h1>
        </div>

        <p className="max-w-[46ch] text-lead leading-relaxed text-ink-muted lg:mb-2">
          {headline}
        </p>
      </div>

      {actions ? <div className="mt-8 flex flex-wrap gap-2.5">{actions}</div> : null}

      {/*
        Two figures, not four.

        These are the two that qualify the score *as a score*: how much of the
        listing the CV speaks to at all, and which dimension dragged it down.
        The other two — what is recoverable, and how long it would take — are
        the subject of the impact plan, where they move.
      */}
      <KpiStrip
        className="mt-12"
        items={[
          {
            label: "Things you cover",
            value: (
              <>
                {summary.evidenced}
                <span className="text-ink-subtle">/{summary.requirements}</span>
              </>
            ),
            detail: [
              summary.unevidenced
                ? `${summary.unevidenced} not in your CV at all`
                : null,
              summary.claimed
                ? `${summary.claimed} of those ${summary.claimed === 1 ? "sits" : "sit"} in your skills list with no job behind ${summary.claimed === 1 ? "it" : "them"}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ") || "Every one has something behind it",
          },
          {
            label: "Biggest gap",
            value: signals.weakest ? Math.round(signals.weakest.score) : "—",
            detail: signals.weakest
              ? `${signals.weakest.label} — your lowest-scoring part`
              : undefined,
            tone: "negative",
          },
        ]}
      />

      {/* Where this sits — full width, now that it is not sharing the row. */}
      <Panels className="mt-4">
        <Panel
          label="How you compare"
          footnote="Worked out from what this job asks for, not from other people. We have no information about anyone else who applied."
        >
          <PositionTrack
            percentile={percentile}
            thresholdPercentile={thresholdPercentile}
          />

          {signals.years.wants !== null ? (
            <div className="mt-7 border-t border-line/60 pt-5">
              <p className="text-caption text-ink-subtle">Experience</p>
              <p className="mt-2 text-body leading-relaxed text-ink">
                Your CV shows{" "}
                <span className="tabular text-ink-strong">{signals.years.has}</span>{" "}
                years. This job asks for{" "}
                <span className="tabular text-ink-strong">
                  {signals.years.wants}+
                </span>
                .
              </p>
            </div>
          ) : null}
        </Panel>

        {/*
          What the job weighs, kept beside where you sit.

          It belongs here rather than three sections down because it qualifies
          the *percentile*, not the findings: you are being placed against this
          listing's priorities, and this is what those priorities are.
        */}
        <Panel
          label="What this job cares about most"
          aside="Worked out from the job"
          footnote="Taken from the job itself — how many things it asks for in each area, and how firmly it asks."
        >
          <Weights items={signals.emphasis} reduced={Boolean(reduced)} />
        </Panel>
      </Panels>
    </div>
  );
}

/**
 * The listing's own weighting, as proportional segments.
 *
 * Not a pie. A pie makes you compare angles, which people are measurably bad
 * at; a single divided bar makes you compare lengths against a shared baseline,
 * which they are good at. It also fits the width of a half panel, which a pie
 * with four labels does not.
 */
function Weights({
  items,
  reduced,
}: {
  items: { label: string; count: number }[];
  reduced: boolean;
}) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  if (!total) return null;

  const shades = ["bg-viz-1", "bg-viz-2", "bg-viz-3", "bg-viz-4"];

  return (
    <div>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {items.map((item, i) => (
          <motion.span
            key={item.label}
            className={shades[i % shades.length]}
            initial={reduced ? false : { width: 0 }}
            animate={{ width: `${(item.count / total) * 100}%` }}
            // A bar arriving: front-loaded, and short enough that four of them
            // staggered still finish inside half a second.
            transition={{
              duration: 0.42,
              ease: [0.23, 1, 0.32, 1],
              delay: reduced ? 0 : i * 0.05,
            }}
          />
        ))}
      </div>
      <ul className="mt-4 space-y-2">
        {items.map((item, i) => (
          <li key={item.label} className="flex items-baseline gap-2.5">
            <span
              aria-hidden
              className={`size-2 shrink-0 translate-y-[-1px] rounded-full ${shades[i % shades.length]}`}
            />
            <span className="min-w-0 flex-1 truncate text-caption text-ink-muted">
              {item.label}
            </span>
            <span className="tabular shrink-0 text-caption text-ink-strong">
              {Math.round((item.count / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
