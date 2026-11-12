"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CircleCheck,
  CircleDashed,
  Gauge,
  PenLine,
} from "lucide-react";
import { ScoreRing } from "@/components/ui/score-ring";
import { useDrawBars } from "@/components/desk/tile";
import { RiseWords } from "@/components/desk/screen-hero";
import { BAR, TINT, type TintName } from "@/components/desk/tints";
import type { Triage } from "@/lib/analysis/triage";
import type { NextAction } from "@/lib/next-action";
import { BAND_LABEL, type MatchStrength, type ScoreBand } from "@/lib/types";
import { cn, positionLabel } from "@/lib/utils";

/**
 * The top of the full breakdown, in the hub's language.
 *
 * It replaced a sky card holding five sizes of type — a giant score, a
 * "/100", the band at heading size, the verdict at heading size again, a
 * lead paragraph — and a row of three more giant figures under it. Every
 * number on it was a different size, which is the "numbers thrown around
 * the page" the redesign set out to remove.
 *
 * Now: one blue tile, the colour of "your next move" on the hub, with the
 * verdict as the one large line and the score in its ring. Under it, four
 * tiles that each say one thing in a sentence, with the number inside the
 * sentence at the sentence's size, and a row of marks that draws in to
 * show how many there are.
 */

export function BreakdownHero({
  name,
  role,
  band,
  triage,
  percentile,
  thresholdPercentile,
  action,
}: {
  name: string;
  role: string;
  band: ScoreBand;
  triage: Triage;
  percentile: number;
  thresholdPercentile: number | null;
  action: NextAction;
}) {
  const clears =
    thresholdPercentile !== null && percentile >= thresholdPercentile;
  const missing = 100 - triage.score;

  return (
    <div>
      <section className="relative isolate overflow-hidden rounded-3xl bg-accent-fill p-6 text-on-accent shadow-float sm:p-9">
        {/* Two slow pools of light, the same as the hub's next-move tile.
            Decorative, transform only. */}
        <span
          aria-hidden
          className="hub-glow float -right-10 -top-16 size-64 bg-[hsl(258_95%_70%/0.55)]"
        />
        <span
          aria-hidden
          className="hub-glow float -bottom-28 left-[58%] size-72 bg-[hsl(199_100%_62%/0.36)]"
        />

        <div className="relative flex flex-wrap-reverse items-end justify-between gap-x-10 gap-y-6">
          <div className="min-w-0 max-w-3xl flex-1 basis-[22rem]">
            <p className="text-body font-medium">
              {name}
              <span className="font-normal"> · {role}</span>
            </p>
            <h1 className="display-lg mt-3 text-balance text-h1 leading-[1.08]">
              <RiseWords text={triage.verdict.headline} />
            </h1>
            <p className="mt-4 max-w-[60ch] text-body leading-relaxed">
              {triage.verdict.detail}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-4">
            <span className="rounded-full bg-surface p-1.5 shadow-card">
              <ScoreRing
                score={triage.score}
                size={92}
                stroke={6}
                label={`Score ${triage.score} out of 100: ${BAND_LABEL[band]}`}
              />
            </span>
            <span className="rounded-pill bg-ink/30 px-3.5 py-1.5 text-body font-semibold ring-1 ring-surface/25">
              {BAND_LABEL[band]}
            </span>
          </div>
        </div>

        {/* The quiet buttons and the band chip darken what is under them
            rather than lightening it: white glass over the lighter pool of
            light measured 3.3:1, dark glass clears 5:1 wherever they sit. */}
        <div className="relative mt-8 flex flex-wrap items-center gap-2.5">
          <Link
            href={action.href}
            className="focus-ring pressable group inline-flex min-h-11 items-center gap-2 rounded-pill bg-surface px-5 py-2 text-left text-body font-semibold leading-snug text-accent shadow-card"
          >
            {action.label}
            <ArrowRight
              className="size-4 shrink-0 transition-transform duration-200 [@media(hover:hover)]:group-hover:translate-x-1"
              aria-hidden
            />
          </Link>
          {action.alternatives.slice(0, 2).map((alternative) => (
            <Link
              key={alternative.href + alternative.label}
              href={alternative.href}
              className="focus-ring pressable inline-flex min-h-11 items-center rounded-pill bg-ink/30 px-5 py-2 text-left text-body font-semibold leading-snug ring-1 ring-surface/25 [@media(hover:hover)]:hover:bg-ink/40"
            >
              {alternative.label}
            </Link>
          ))}
        </div>
      </section>

      <div className="stagger mt-4 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
        <Fact
          tint="sky"
          icon={PenLine}
          title={
            triage.recoverable
              ? `${triage.recoverable} ${triage.recoverable === 1 ? "point" : "points"} to win back by rewording`
              : "Nothing here is a wording problem"
          }
          line={
            triage.rewrites.length
              ? `${triage.rewrites.length} ${triage.rewrites.length === 1 ? "line" : "lines"} to rewrite, about ${triage.minutes} minutes.`
              : "Rewording your CV will not move this score."
          }
          marks={triage.rewrites.map(() => "needs-evidence" as MatchStrength)}
        />
        <Fact
          tint="pink"
          icon={CircleDashed}
          title={
            triage.gaps.length
              ? `${triage.gaps.length} ${triage.gaps.length === 1 ? "thing" : "things"} your CV does not show`
              : "Nothing it asks for is missing"
          }
          line={
            triage.gaps.length
              ? `No rewrite fixes ${triage.gaps.length === 1 ? "it" : "these"}: you would need to have done ${triage.gaps.length === 1 ? "it" : "them"}.`
              : "Every requirement has something behind it."
          }
          marks={triage.gaps.map(() => "missing" as MatchStrength)}
        />
        <Fact
          tint="mint"
          icon={CircleCheck}
          title={`${triage.strengths.length} ${triage.strengths.length === 1 ? "thing" : "things"} you have already proved`}
          line={`Each one backed by a line in a job you listed.`}
          marks={triage.strengths.map(() => "strong" as MatchStrength)}
        />
        <Fact
          tint="lavender"
          icon={Gauge}
          title={`${positionLabel(percentile)} of what this job asks for`}
          line={
            thresholdPercentile !== null
              ? clears
                ? "You are above the bar this job sets."
                : "You are below the bar this job sets."
              : "Worked out from what the job asks for, not from other people."
          }
          track={{ percentile, threshold: thresholdPercentile }}
        />
      </div>

      {/*
        Where the rest of the missing points are. Without it the reader does
        the sum — 72, so 28 missing; rewording wins 3 back — and is left
        holding 25 points nobody explained.
      */}
      <p className="mt-4 max-w-[80ch] text-caption leading-relaxed text-ink-muted">
        You are {missing} {missing === 1 ? "point" : "points"} short of 100.
        {triage.recoverable
          ? ` Rewording wins back ${triage.recoverable}. The rest sits in experience this job asks for, and in how the whole CV reads.`
          : " None of it is in the wording: it sits in experience this job asks for, and in how the whole CV reads."}{" "}
        The breakdown below shows where every point went. We have no information
        about anyone else who applied.
      </p>
    </div>
  );
}

/**
 * One fact, one sentence, one row of marks.
 *
 * Not a link, so it does not lean or lift: a tile that moves under the
 * pointer promises to go somewhere. Its marks still draw in when it
 * arrives, which is the part that is information rather than affordance.
 */
function Fact({
  tint,
  icon: Icon,
  title,
  line,
  marks,
  track,
}: {
  tint: TintName;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  line: string;
  marks?: MatchStrength[];
  track?: { percentile: number; threshold: number | null };
}) {
  const { ref } = useDrawBars();
  const t = TINT[tint];
  return (
    <div
      ref={ref as React.Ref<HTMLDivElement>}
      className={cn("flex min-w-0 flex-col rounded-3xl p-5", t.tile, t.ink)}
    >
      <div className="flex items-center gap-2.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-surface">
          <Icon className="size-5" aria-hidden />
        </span>

        <div
          aria-hidden
          className="flex h-11 min-w-0 flex-1 items-center rounded-2xl bg-surface px-3.5"
        >
          {track ? (
            <span className="relative block h-2.5 w-full rounded-full bg-sunken">
              <span
                data-bar
                className={cn(
                  "absolute inset-y-0 left-0 origin-left rounded-full",
                  t.fill,
                )}
                style={{ width: `${Math.max(2, track.percentile)}%` }}
              />
              {track.threshold !== null ? (
                <span
                  className="absolute -top-1.5 h-[22px] w-[3px] -translate-x-1/2 rounded-full bg-ink-strong"
                  style={{ left: `${track.threshold}%` }}
                />
              ) : null}
            </span>
          ) : marks?.length ? (
            <span className="flex w-full gap-1.5 overflow-hidden">
              {marks.slice(0, 9).map((state, i) => (
                <span
                  key={i}
                  data-bar
                  className={cn(
                    "block h-2.5 min-w-0 max-w-6 flex-1 origin-left rounded-full",
                    BAR[state],
                  )}
                />
              ))}
            </span>
          ) : (
            <span className="block h-2.5 w-full rounded-full bg-sunken" />
          )}
        </div>
      </div>

      <p className="mt-4 text-lead font-semibold">{title}</p>
      <p className="mt-1 text-caption leading-relaxed">{line}</p>
    </div>
  );
}
