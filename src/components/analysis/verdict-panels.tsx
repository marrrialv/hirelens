"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { AnimatedNumber } from "@/components/motion/animated-number";
import {
  ClaimVsShown,
  EvidenceBasis,
  KpiStrip,
  Panel,
  Panels,
  PositionTrack,
  RankedBars,
} from "./panels";
import type { AnalysisSignals, FindingsSummary } from "@/lib/analysis/findings";
import { BAND_LABEL, type DimensionScore, type ScoreBand } from "@/lib/types";

/**
 * The verdict, composed across the page rather than down it.
 *
 * ## The shape
 *
 *   the score, large              a KPI strip: four quantities
 *   ─────────────────────────────────────────────────────────
 *   where the points went    │    where this sits
 *   ─────────────────────────────────────────────────────────
 *   claimed vs demonstrated  │    what this listing weighs
 *
 * Three horizontal bands under one headline figure. Each band is a pair of
 * questions that are only meaningful next to each other — a score against the
 * requirements it came from, a distribution against a threshold, a claim
 * against its proof.
 *
 * ## Why the score is still alone at the top
 *
 * It is the answer, and an answer sharing a row with three other numbers is not
 * an answer, it is a metric. Everything below elaborates on it; nothing beside
 * it competes.
 */
export function VerdictPanels({
  score,
  band,
  ceiling,
  headline,
  dimensions,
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
  dimensions: DimensionScore[];
  percentile: number;
  thresholdPercentile: number | null;
  summary: FindingsSummary;
  signals: AnalysisSignals;
  actions?: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const gain = Math.max(0, ceiling - score);
  const matched = summary.evidenced;
  const hours = signals.minutesToCeiling / 60;

  const ranked = React.useMemo(
    () => [...dimensions].sort((a, b) => a.score - b.score),
    [dimensions],
  );

  return (
    <div>
      {/* The answer. Alone. */}
      <div className="grid grid-cols-1 items-end gap-x-12 gap-y-8 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div>
          <p className="flex items-baseline">
            <AnimatedNumber
              value={score}
              duration={reduced ? 0 : 0.9}
              className="tabular display text-[clamp(4.5rem,12vw,7rem)] leading-[0.82] tracking-[-0.03em] text-ink-strong"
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

      {/* Four quantities, read as a set. */}
      <KpiStrip
        className="mt-12"
        items={[
          {
            label: "Requirements you address",
            value: (
              <>
                {matched}
                <span className="text-ink-subtle">/{summary.requirements}</span>
              </>
            ),
            /*
              Says what the remainder actually is.

              This read "11 fall short of what the listing asks for" while the
              CV named four of those requirements — two in roles, two in a
              skills list. "Falls short" is not what a reader understands by a
              partial match, and it is not what they understand by a skill they
              listed. The two states are now counted separately, because they
              need completely different work: one needs a rewrite, the other
              needs experience.
            */
            detail: [
              summary.unevidenced
                ? `${summary.unevidenced} not in your CV at all`
                : null,
              // "2 claimed" beside "4/12" and "8 not in your CV" invites the
              // reader to add three numbers that do not sum to twelve. The
              // claimed ones are a subset of the four, so the phrasing says so.
              summary.claimed
                ? `${summary.claimed} of those ${summary.claimed === 1 ? "is a claim" : "are claims"} with no role behind ${summary.claimed === 1 ? "it" : "them"}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ") || "Every requirement has something behind it",
          },
          {
            label: "Biggest gap",
            value: signals.weakest ? Math.round(signals.weakest.score) : "—",
            detail: signals.weakest
              ? `${signals.weakest.label}, your lowest-scoring dimension`
              : undefined,
            tone: "negative",
          },
          {
            label: "Recoverable",
            value: gain > 0 ? `+${gain}` : "0",
            detail:
              gain > 0
                ? `would take this to ${ceiling} out of 100`
                : "no modelled remedy on this application",
            tone: gain > 0 ? "positive" : "default",
          },
          {
            label: "Time to get there",
            value:
              signals.minutesToCeiling >= 60
                ? `${Math.round(hours * 10) / 10}h`
                : `${signals.minutesToCeiling}m`,
            detail: "across every change with a modelled effect",
          },
        ]}
      />

      {/* Where the points went, beside where this sits. */}
      <Panels className="mt-4">
        <Panel
          label="Where the points went"
          aside={
            signals.strongest ? `Strongest: ${signals.strongest.label}` : undefined
          }
          footnote="Each dimension is scored out of 100 before weighting. The overall score weights them by how heavily this listing leans on each."
        >
          <RankedBars
            items={ranked.map((dimension) => ({
              label: dimension.label,
              value: dimension.score,
            }))}
          />
        </Panel>

        <Panel
          label="Where this sits"
          footnote="A modelled distribution, not a measurement of real applicants — this product has no data on other people's applications."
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
                years against the{" "}
                <span className="tabular text-ink-strong">
                  {signals.years.wants}+
                </span>{" "}
                this listing asks for.
              </p>
            </div>
          ) : null}
        </Panel>
      </Panels>

      {/* Claim against proof, beside what the listing weighs. */}
      <Panels className="mt-4">
        <Panel
          label="What your CV claims against what it shows"
          footnote="A skills list is a claim; a line inside a dated role is evidence. Screening weights the two very differently, which is why this split is worth more than the total."
        >
          {signals.claimedOnly.count + signals.demonstrated.count > 0 ? (
            <>
              <ClaimVsShown
                demonstrated={signals.demonstrated.count}
                claimedOnly={signals.claimedOnly.count}
              />
              {signals.claimedOnly.items.length ? (
                <p className="mt-5 text-caption leading-relaxed text-ink-muted">
                  Claimed only:{" "}
                  <span className="text-ink-strong">
                    {signals.claimedOnly.items.slice(0, 4).join(", ")}
                  </span>
                  {signals.claimedOnly.items.length > 4
                    ? ` and ${signals.claimedOnly.items.length - 4} more`
                    : ""}
                  .
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-body text-ink-muted">
              Nothing in your CV is claimed without a role behind it.
            </p>
          )}
        </Panel>

        <Panel
          label="What this listing weighs"
          aside="By the engine's own weighting"
          footnote={
            signals.basis
              ? undefined
              : "Weights are derived from the listing's own structure — how many requirements it states in each area, and how strongly."
          }
        >
          <Weights items={signals.emphasis} reduced={Boolean(reduced)} />

          {signals.basis && signals.basis.observed + signals.basis.inferred > 0 ? (
            <div className="mt-7 border-t border-line/60 pt-5">
              <p className="text-caption text-ink-subtle">
                What the company findings rest on
              </p>
              <div className="mt-3">
                <EvidenceBasis
                  observed={signals.basis.observed}
                  inferred={signals.basis.inferred}
                />
              </div>
            </div>
          ) : null}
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
            transition={{
              duration: 0.55,
              ease: [0.4, 0, 0.6, 1],
              delay: reduced ? 0 : i * 0.06,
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
