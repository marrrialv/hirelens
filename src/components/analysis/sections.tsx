"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { EASE_OUT } from "@/lib/motion";
import { FindingCard } from "@/components/analysis/finding-card";
import { PositionTrack } from "@/components/analysis/panels";
import type { Triage } from "@/lib/analysis/triage";
import { BAND_LABEL, type DimensionScore, type ScoreBand } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The analysis, as four sections that each answer one question.
 *
 * The page this replaces had six full-width panels answering the reader's first
 * two questions three times each, and AWS appeared in five of them. Each
 * section here renders exactly one bucket from `triage()`, so a requirement
 * that appears in one cannot appear in another.
 *
 *   1  Verdict         where you stand, and why
 *   2  What's working  the requirements already proven, quoted
 *   3  What's costing  every finding, once, with its evidence
 *   4  What to fix     the editing work, ranked by points per minute
 */

/* ------------------------------------------------------------ 1. Verdict --- */

export function Verdict({
  triage,
  band,
  percentile,
  thresholdPercentile,
  dimensions,
  actions,
}: {
  triage: Triage;
  band: ScoreBand;
  percentile: number;
  thresholdPercentile: number | null;
  /** The seven parts the total is made of. */
  dimensions: DimensionScore[];
  actions?: React.ReactNode;
}) {
  const reduced = useReducedMotion();

  return (
    <div>
      {/*
        THE TOTAL, IN ITS BOX.

        This was a pale blue rounded card — the one tinted surface on the
        page, which is a defensible way to say "read this first" and the
        wrong object entirely for a scorecard. A card states its total in
        a ruled box, heavier than anything else on the sheet, and prints
        the result in words underneath. The box is drawn with a 2px rule
        and sits on the stock; nothing is tinted and nothing floats.

        The grid is a hairline-gapped pair of cells, so the total and the
        verdict read as two columns of one header block rather than as a
        figure with a paragraph beside it.
      */}
      <div className="border-y-2 border-line-heavy">
        <div className="grid grid-cols-1 items-stretch gap-px bg-line-strong lg:grid-cols-[auto_minmax(0,1fr)]">
          <div className="bg-canvas px-5 py-6 sm:px-7 lg:pr-10">
            <p className="flex items-baseline">
              <AnimatedNumber
                value={triage.score}
                duration={reduced ? 0 : 0.9}
                className="tabular text-figure-lg font-semibold leading-[0.84] tracking-[-0.04em] text-ink-strong"
              />
              <span className="tabular ml-2 text-h3 font-normal text-print">
                /100
              </span>
            </p>
            <h1 className="mt-4 text-h3 font-semibold tracking-[-0.018em] text-ink-strong">
              {BAND_LABEL[band]}
            </h1>
          </div>

          {/*
          The verdict, not a summary.

          One sentence naming where the points actually are, then one paragraph
          explaining what to do about it. Where the recoverable figure is small
          this is the section that says *why* rather than reporting a number
          that reads as "this product has nothing for you".
        */}
          {/*
            THE SEVEN PARTS, BESIDE THE TOTAL.

            This is the contract's first viewport and it was missing: a
            headline and a paragraph stood here, which is a summary of the
            card rather than the card itself. A scorecard's whole claim is
            that the total is checkable, and a total you cannot see the
            parts of is exactly the verdict-handed-down this world
            refuses.

            One row per dimension: what it measures, a bar whose length is
            the fraction earned, the points earned, the points available,
            and what it left on the table in red. The reader can add the
            earned column and arrive at the figure on the left without
            scrolling and without opening anything.
          */}
          <div className="bg-canvas">
            <div className="flex items-baseline justify-between gap-4 border-b border-line-strong px-5 py-2.5 sm:px-7">
              <p className="microlabel text-print">Where the points came from</p>
              <p className="microlabel text-print">Earned · of · short</p>
            </div>
            <ul className="register">
              {dimensions.map((dimension) => {
                const available = dimension.weight * 100;
                const earned = (dimension.score / 100) * available;
                const short = available - earned;
                return (
                  <li key={dimension.key} className="flex items-center gap-3 px-5 py-[7px] sm:px-7">
                    <span className="min-w-0 flex-1 truncate text-caption text-ink">
                      {dimension.label}
                    </span>
                    <span aria-hidden className="hidden h-[6px] w-20 shrink-0 bg-sunken sm:block">
                      <span
                        className="block h-full bg-ink-strong"
                        style={{ width: `${Math.round((earned / available) * 100)}%` }}
                      />
                    </span>
                    <span className="tabular shrink-0 text-caption font-semibold text-ink-strong">
                      {Math.round(earned)}
                    </span>
                    <span className="tabular w-11 shrink-0 text-right text-caption text-print">
                      of {Math.round(available)}
                    </span>
                    <span
                      className={cn(
                        "tabular w-9 shrink-0 text-right text-caption",
                        short >= 1 ? "text-negative" : "text-print-faint",
                      )}
                    >
                      {short >= 1 ? `−${Math.round(short)}` : "—"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/*
          The action sits on the heavy rule that closes the header — where
          a printed form puts the thing you do after reading it, and what
          the contract promised. The verdict sentence sits beside it, so
          the instruction and its reason are one line rather than a
          paragraph with three boxes restating it underneath.
        */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t-2 border-line-heavy bg-canvas px-5 py-4 sm:px-7">
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
          <p className="min-w-0 flex-1 text-caption leading-relaxed text-ink-muted">
            {triage.verdict.headline}
          </p>
        </div>
      </div>

      {/*
        The three quantities, as one printed line.

        They were three equal bordered boxes, each a big figure over a
        small label — the hero-metric template, three times, restating
        what the header had already said. A scorecard writes its summary
        as a line of the card: figures inline, each in the ink that says
        what it is.
      */}
      <dl className="flex flex-wrap items-baseline gap-x-7 gap-y-2 border-b border-line-strong px-5 py-3 sm:px-7">
        <div className="flex items-baseline gap-2">
          <dt className="microlabel text-print">Can gain</dt>
          <dd className="tabular text-body font-semibold text-ink-strong">
            +{triage.recoverable}
            {triage.rewrites.length ? (
              <span className="ml-1.5 font-normal text-print">
                by rewriting {triage.rewrites.length}{" "}
                {triage.rewrites.length === 1 ? "line" : "lines"}, about {triage.minutes} min
              </span>
            ) : null}
          </dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="microlabel text-print">Not done</dt>
          <dd className="tabular text-body font-semibold text-negative">{triage.gaps.length}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="microlabel text-print">Proved</dt>
          <dd className="tabular text-body font-semibold text-ink-strong">
            {triage.strengths.length}
          </dd>
        </div>
      </dl>

      {/*
        Where the rest of the missing points are.

        Without this the reader does the arithmetic — 72, so 28 missing;
        rewriting wins 3 back — and is left holding 25 unexplained points.
        The breakdown below accounts for all of them, so say so here.
      */}
      <p className="mt-3 text-caption leading-relaxed text-ink-subtle">
        You are {100 - triage.score} points short of 100. Rewriting wins back{" "}
        <span className="tabular">{triage.recoverable}</span>. The rest sits in
        experience this job asks for, and in how the whole CV reads — the
        breakdown below shows exactly where every point went.
      </p>

      <div className="panel mt-4 px-5 py-5 sm:px-7 sm:py-6">
        <p className="text-caption text-ink-subtle">How you compare</p>
        <div className="mt-4">
          <PositionTrack
            percentile={percentile}
            thresholdPercentile={thresholdPercentile}
          />
        </div>
        <p className="mt-4 text-caption leading-relaxed text-ink-subtle">
          Worked out from what this job asks for, not from other people. We
          have no information about anyone else who applied.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------ 2. What's working --- */

export function WhatsWorking({ triage }: { triage: Triage }) {
  const reduced = useReducedMotion();
  if (!triage.strengths.length) return null;

  return (
    <ul className="overflow-hidden rounded-xl bg-surface">
      {triage.strengths.map((strength, index) => (
        <motion.li
          key={strength.name}
          className="flex gap-4 border-t border-line/60 px-5 py-4 first:border-t-0 sm:px-7"
          initial={reduced ? false : { y: 8 }}
          whileInView={{ y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{
            duration: reduced ? 0 : 0.3,
            delay: reduced ? 0 : Math.min(index * 0.05, 0.2),
            ease: EASE_OUT,
          }}
        >
          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-positive-soft">
            <Check className="size-3 text-positive" strokeWidth={3} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="text-body font-semibold text-ink-strong">
                {strength.name}
              </span>
              {strength.required ? (
                <span className="rounded-pill bg-sunken px-2 py-0.5 text-meta text-ink-muted">
                  Required
                </span>
              ) : null}
            </span>
            {/*
              The candidate's own words. This is the whole reason the section
              exists: "you are strong on X" is a compliment, and "you are strong
              on X *because you wrote this line*" is evidence they can point a
              screener at.
            */}
            <span className="mt-1.5 block text-body leading-relaxed text-ink-muted">
              &ldquo;{strength.quote}&rdquo;
            </span>
            <span className="mt-1 block text-caption text-ink-subtle">
              {strength.locator}
            </span>
          </span>
        </motion.li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------- 3. What's costing you --- */

/**
 * Every finding, once — and the plan is the same list.
 *
 * ## Why this absorbed "what to fix first"
 *
 * They were two sections rendering the same bucket. The first showed each
 * rewrite with its evidence; the second showed the same rewrites again as
 * checkboxes, in a different order, under a heading that promised something
 * new. Measured on the rebuilt page, AWS still appeared three times — once in
 * the verdict, once as a finding, once as a task — which is the duplication
 * this whole rebuild exists to remove, reintroduced one layer down.
 *
 * A rewrite is one thing that happens to have two uses: evidence to read, and
 * work to plan. So the card carries both. Tick it and the projection above
 * responds; open it and the evidence is underneath. One appearance, two
 * affordances, no second list.
 *
 * ## The two groups are the product's central distinction
 *
 * Above the line: things a sentence can fix, ranked by points per minute, each
 * selectable. Below it: experience no sentence creates, ranked by damage, with
 * no checkbox at all — because offering to "fix" a degree the candidate does
 * not have is the product pretending it has advice.
 *
 * The projection sits with the rewrites and nowhere near the gaps, so the
 * number can never appear to promise something the second group cannot deliver.
 */
export function WhatsCosting({ triage }: { triage: Triage }) {
  const reduced = useReducedMotion();
  const [chosen, setChosen] = React.useState<Set<string>>(
    () => new Set(triage.rewrites.map((f) => f.id)),
  );

  const selected = triage.rewrites.filter((f) => chosen.has(f.id));
  const gained = Math.round(selected.reduce((total, f) => total + f.points, 0));
  const minutes = selected.reduce((total, f) => total + (f.minutes ?? 30), 0);
  const projected = Math.min(triage.ceiling, triage.score + gained);

  const toggle = (id: string) =>
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-10">
      {triage.rewrites.length ? (
        <div>
          <Group
            title="What you can fix by rewriting"
            detail="You have done these things. Your CV describes them in a way that will not get you credit for them."
            count={triage.rewrites.length}
          >
            {triage.rewrites.map((finding, index) => (
              <FindingCard
                key={finding.id}
                finding={finding}
                rank={index + 1}
                defaultOpen={index === 0}
                selected={chosen.has(finding.id)}
                onToggle={() => toggle(finding.id)}
              />
            ))}
          </Group>

          {/*
            The projection sits *below* the work rather than above it.

            Cause then effect: the reader ticks a row and the number under it
            moves. Putting the figure first made it a headline the list happened
            to explain, and it meant the two things that change together were
            never on screen at the same time on a phone.
          */}
          <div className="mt-4 rounded-xl bg-surface px-5 py-6 sm:px-7">
            <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
              <div>
                <p className="text-caption text-ink-subtle">
                  Your score if you make the changes you ticked
                </p>
                <p className="mt-2 flex items-baseline">
                  {/*
                    No `key`. `AnimatedNumber` retargets from whatever is on
                    screen, so ticking three rows reads as one value climbing
                    rather than three counters resetting to zero.
                  */}
                  <AnimatedNumber
                    value={projected}
                    duration={reduced ? 0 : 0.42}
                    className="tabular display text-figure leading-none text-ink-strong"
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
                  tone={gained > 0 ? "positive" : undefined}
                />
                <Metric
                  value={
                    minutes >= 60
                      ? `${Math.round((minutes / 60) * 10) / 10}h`
                      : `${minutes}m`
                  }
                  label="of work"
                />
              </div>
            </div>

            <div className="relative mt-6 h-1.5 overflow-hidden rounded-full bg-sunken">
              <motion.span
                aria-hidden
                className="absolute inset-y-0 left-0 rounded-full bg-ink/[0.16]"
                animate={{ width: `${projected}%` }}
                transition={
                  reduced ? { duration: 0 } : { duration: 0.42, ease: EASE_OUT }
                }
              />
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 rounded-full bg-ink-strong"
                style={{ width: `${triage.score}%` }}
              />
            </div>
            <div className="mt-2.5 flex justify-between text-caption text-ink-subtle">
              <span>
                Now{" "}
                <span className="tabular text-ink-strong">{triage.score}</span>
              </span>
              <span>
                If you make them all{" "}
                <span className="tabular text-ink-strong">
                  {triage.ceiling}
                </span>
              </span>
            </div>
            <p className="mt-4 text-caption leading-relaxed text-ink-subtle">
              An estimate of how strong this application becomes, worked out
              against this one job. It is never a prediction of whether you
              get the interview.
            </p>
          </div>
        </div>
      ) : null}

      {triage.gaps.length ? (
        <Group
          title="What you can't fix by rewriting"
          detail="The job asks for these and your CV does not show them. Better wording will not change that — worth knowing before you spend an evening editing."
          count={triage.gaps.length}
          collapsible
          openLabel="See what they are"
        >
          {triage.gaps.map((finding, index) => (
            <FindingCard
              key={finding.id}
              finding={finding}
              rank={index + 1}
              defaultOpen={!triage.rewrites.length && index === 0}
            />
          ))}
        </Group>
      ) : null}
    </div>
  );
}

function Group({
  title,
  detail,
  count,
  collapsible,
  openLabel,
  children,
}: {
  title: string;
  detail: string;
  count: number;
  /** Render the list closed, with the heading and count still in place. */
  collapsible?: boolean;
  openLabel?: string;
  children: React.ReactNode;
}) {
  const head = (
    <>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="display text-h3 text-ink-strong">{title}</h3>
        <span className="tabular text-caption text-ink-subtle">{count}</span>
      </div>
      <p className="mb-4 max-w-2xl text-body leading-relaxed text-ink-muted">
        {detail}
      </p>
    </>
  );

  if (!collapsible) {
    return (
      <div>
        {head}
        <div className="overflow-hidden rounded-xl bg-surface">{children}</div>
      </div>
    );
  }

  return (
    <details className="group/list">
      <summary className="focus-ring -mx-1 block cursor-pointer list-none rounded-lg px-1 [&::-webkit-details-marker]:hidden">
        {head}
        <span className="inline-flex items-center gap-1.5 text-caption font-medium text-accent">
          <ChevronDown
            className="size-3.5 transition-transform duration-[var(--dur-react)] ease-[var(--ease-snap)] group-open/list:rotate-180"
            aria-hidden
          />
          <span className="group-open/list:hidden">{openLabel ?? "See them"}</span>
          <span className="hidden group-open/list:inline">Hide</span>
        </span>
      </summary>
      <div className="mt-4 overflow-hidden rounded-xl bg-surface">{children}</div>
    </details>
  );
}

function Metric({
  value,
  label,
  tone,
}: {
  value: string;
  label: string;
  tone?: "positive";
}) {
  return (
    <span className="block">
      <span
        className={cn(
          "tabular block text-h3 leading-none",
          tone === "positive" ? "text-positive" : "text-ink-strong",
        )}
      >
        {value}
      </span>
      <span className="mt-1 block text-caption text-ink-subtle">{label}</span>
    </span>
  );
}
