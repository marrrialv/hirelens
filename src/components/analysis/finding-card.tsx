"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { Check, ChevronDown } from "lucide-react";
import { SPRING } from "@/lib/motion";
import type { TriagedFinding } from "@/lib/analysis/triage";
import { cn, formatPoints } from "@/lib/utils";

/**
 * One finding, once, with everything it needs and nothing it doesn't.
 *
 * ## The seven things a finding has to say
 *
 * The old page spread these across three sections and dropped four of them.
 * Opening the AWS card produced, in full: `1`, `Claimed, not shown · Required`,
 * `+1`, `points · 15m`. A rank, a state, a number and a duration — no listing
 * quote, no CV quote, no reason it matters, no instruction.
 *
 * Every card now carries all seven, and the order is the order a reader needs
 * them in:
 *
 *   1  the problem          the requirement, and what state it is in
 *   2  what they asked for  the listing's own line, verbatim
 *   3  what your CV shows   your own line, verbatim — or the absence, named
 *   4  why it matters       how this reads to whoever screens it
 *   5  what to change       the instruction
 *   6  impact               points, from the engine
 *   7  effort               minutes, from the engine
 *
 * ## Collapsed carries the decision, expanded carries the evidence
 *
 * Closed, a card shows only what is needed to decide whether to open it: the
 * requirement, its state, and what it is worth. That is progressive disclosure
 * doing real work — sixteen findings fully expanded is the wall of text this
 * rebuild exists to remove, and sixteen collapsed rows is a list you can rank
 * at a glance.
 *
 * ## Two tracks, two vocabularies
 *
 * A `rewrite` is worth points and takes minutes; a `gap` is worth nothing to
 * rewrite and takes an honest sentence instead. Showing "+0 points · —" on a
 * degree the candidate does not have would be the product pretending it has
 * advice, so the gap track says plainly that no wording changes it.
 */

const STATE_LABEL: Record<string, string> = {
  claimed: "In your skills list, but not in any job",
  missing: "Not in your CV at all",
  partial: "Mentioned once, in passing",
  weak: "You did something similar, not this",
};

const STATE_DOT: Record<string, string> = {
  claimed: "bg-caution-fill",
  missing: "bg-negative-fill",
  partial: "bg-caution-fill/70",
  weak: "bg-caution-fill/70",
};

export function FindingCard({
  finding,
  rank,
  defaultOpen = false,
  selected,
  onToggle,
}: {
  finding: TriagedFinding;
  rank: number;
  defaultOpen?: boolean;
  /*
   * Selection, where the finding is also a piece of work.
   *
   * A rewrite is both evidence to read and a task to plan, and those were two
   * sections listing the same findings — the duplication this rebuild set out
   * to remove, reintroduced one layer down. The card carries the checkbox now,
   * so the thing you read the evidence for is the thing you tick, and the
   * projection above responds to it.
   *
   * Undefined on gaps: there is nothing to select, because no rewrite recovers
   * them.
   */
  selected?: boolean;
  onToggle?: () => void;
}) {
  const reduced = useReducedMotion();
  const [open, setOpen] = React.useState(defaultOpen);
  const isRewrite = finding.track === "rewrite";

  return (
    <div className="tile overflow-hidden">
      <div
        className={cn(
          "flex items-start",
          "transition-colors duration-[var(--dur-react)] ease-[var(--ease-snap)]",
          "hover:bg-raised/70",
        )}
      >
      {/*
        The checkbox is a sibling of the disclosure, not a child of it.

        It was briefly nested inside the button — invalid HTML, and the inner
        control was `aria-hidden` so it could only be reached with a mouse. Two
        buttons side by side is the honest structure: one selects the work, one
        opens the evidence, and both are reachable by keyboard with their own
        accessible name.
      */}
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          role="checkbox"
          aria-checked={Boolean(selected)}
          aria-label={`Include "${finding.title}" in the plan`}
          className="focus-ring shrink-0 py-4 pl-5 pr-1 sm:pl-7"
        >
          <span
            aria-hidden
            className={cn(
              "grid size-[18px] place-items-center rounded-[6px] border",
              "transition-colors duration-[var(--dur-react)] ease-[var(--ease-snap)]",
              selected
                ? "border-ink-strong bg-ink-strong"
                : "border-line-strong bg-surface",
            )}
          >
            {selected ? <Check className="size-3 text-ink-inverted" strokeWidth={3} /> : null}
          </span>
        </button>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn(
          "focus-ring group flex min-w-0 flex-1 items-start gap-4 py-4 pr-5 text-left sm:pr-7",
          onToggle ? "pl-3" : "pl-5 sm:pl-7",
        )}
      >
        {onToggle ? null : (
          <span className="tabular mt-1 w-4 shrink-0 text-caption text-ink-subtle">
            {rank}
          </span>
        )}

        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="display text-h3 text-ink-strong">{finding.title}</span>
            {finding.required ? (
              <span className="rounded-pill bg-sunken px-2 py-0.5 text-meta text-ink-muted">
                Required
              </span>
            ) : null}
          </span>

          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span
              aria-hidden
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                STATE_DOT[finding.state] ?? "bg-caution-fill",
              )}
            />
            <span className="text-caption text-ink-muted">
              {STATE_LABEL[finding.state] ?? "Needs evidence"}
            </span>
          </span>

          {/*
            The other requirements the listing packed into the same sentence.

            Named rather than hidden: the reader should be able to see that this
            one finding is answering four things the listing asked for, which is
            also why its cost is larger than its neighbours'.
          */}
          {finding.alsoCovers.length ? (
            <span className="mt-1.5 block text-caption text-ink-subtle">
              Also covers {finding.alsoCovers.join(" · ")}
            </span>
          ) : null}
        </span>

        <span className="mt-0.5 flex shrink-0 items-center gap-3">
          <span className="text-right">
            <span
              className={cn(
                "tabular block text-body",
                isRewrite ? "text-positive" : "text-ink-strong",
              )}
            >
              {isRewrite ? `+${formatPoints(finding.points)}` : finding.cost < 1 ? "<1" : `−${formatPoints(finding.cost)}`}
            </span>
            <span className="mt-0.5 block text-meta text-ink-subtle">
              {isRewrite
                ? finding.minutes
                  ? `~${finding.minutes} min`
                  : "points"
                : Math.round(finding.cost) === 1
                  ? "point"
                  : "points"}
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              "size-4 text-ink-subtle transition-transform duration-[var(--dur-react)] ease-[var(--ease-snap)]",
              open && "rotate-180",
            )}
          />
        </span>
      </button>
      </div>

      {/*
        Height, because there is no transform that opens a box — and the content
        inside carries no opacity of its own, so a stalled compositor leaves the
        evidence readable rather than leaving an empty gap where it should be.
      */}
      <motion.div
        initial={false}
        animate={{ height: open ? "auto" : 0 }}
        transition={reduced ? { duration: 0 } : SPRING}
        className="overflow-hidden"
      >
        <div className="bg-raised/60 px-5 pb-6 pt-5 sm:px-7">
          <div className="grid gap-5 sm:grid-cols-2">
            <Evidence
              label="They ask for"
              quote={finding.listing?.quote ?? ""}
              locator={finding.listing?.locator}
            />
            {finding.cv?.quote ? (
              <Evidence
                label="Your CV"
                quote={finding.cv.quote}
                locator={finding.cv.locator}
              />
            ) : (
              <div>
                <p className="microlabel">
                  Your CV
                </p>
                <p className="mt-1.5 text-body leading-relaxed text-ink-muted">
                  {finding.cvSummary ?? "Nothing in your CV addresses this."}
                </p>
              </div>
            )}
          </div>

          {/*
            The engine's own verdict, and the specific absence.

            Both were computed per requirement and rendered nowhere. The card
            was carrying a hedged "how this reads" paragraph — which is about
            the screener's likely impression — while the flat statement of what
            was actually found, and what was actually missing, sat unused. The
            impression is the softer of the two and it was doing the harder
            one's job.

            `gap` is null wherever nothing is missing, so a fully evidenced
            requirement prints a verdict and stops.
          */}
          {finding.assessment || finding.gap ? (
            <div className="mt-5 border-t border-line/60 pt-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {finding.assessment ? (
                  <div>
                    <p className="microlabel">Verdict</p>
                    <p className="mt-1.5 text-body leading-relaxed text-ink">
                      {finding.assessment}
                    </p>
                  </div>
                ) : null}
                {finding.gap ? (
                  <div>
                    <p className="microlabel">What&rsquo;s missing</p>
                    <p className="mt-1.5 text-body leading-relaxed text-ink">{finding.gap}</p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {finding.reading ? (
            <div className="mt-5 border-t border-line/60 pt-4">
              <p className="microlabel">
                How a recruiter reads this
              </p>
              <p className="mt-1.5 max-w-2xl text-body leading-relaxed text-ink">
                {finding.reading}
              </p>
            </div>
          ) : null}

          <div
            className={cn(
              "mt-5 rounded-xl px-4 py-3.5",
              isRewrite ? "bg-accent/[0.055]" : "bg-sunken/60",
            )}
          >
            <p
              className={cn(
                "text-caption",
                isRewrite ? "text-accent" : "text-ink-muted",
              )}
            >
              {isRewrite ? "What to change" : "Why rewriting won't help"}
            </p>
            <p className="mt-1 max-w-2xl text-body leading-relaxed text-ink-strong">
              {isRewrite
                ? finding.fix
                : `The job asks for this and your CV does not show it. No wording will create experience you have not had, and it costs you ${formatPoints(finding.cost)} ${Math.round(finding.cost) === 1 ? "point" : "points"}. So the question is whether you have actually done this and left it off your CV — or whether this job is a reach, and a closer one is worth more of your evening.`}
            </p>

            {/*
              What the change is worth, on this one requirement.

              Points and minutes are already on the collapsed row, and they are
              properties of the *task*. This is a property of the *candidate*:
              how well this requirement is answered now, and how well it would
              be answered afterwards. It is the difference between "this is
              worth 3 points" and "this takes you from barely credible to
              clearly evidenced", and only the second one tells you what you
              are buying.

              Drawn only when the engine says the gain is real. The scorer
              leaves `strengthPotential` equal to `strengthNow` wherever no
              rewrite honestly moves it — a requirement you do not meet cannot
              be written into being — and a bar that always showed an
              improvement would be the product inventing one.
            */}
            {finding.strengthPotential > finding.strengthNow ? (
              <StrengthGain now={finding.strengthNow} after={finding.strengthPotential} />
            ) : null}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/**
 * How well this requirement is answered now, and after the change.
 *
 * One track, two fills: the solid part is where the CV stands today and the
 * pale extension is what the rewrite adds. Layered rather than placed side by
 * side, because the reader is being shown one quantity growing, not two
 * quantities compared — the gain has to look like the same bar getting longer.
 *
 * The numbers are printed as well as drawn. A ten-point scale rendered at forty
 * pixels cannot be read off to the unit, and "3 → 7" is the part somebody
 * repeats to themselves.
 */
function StrengthGain({ now, after }: { now: number; after: number }) {
  const pct = (value: number) => `${Math.max(0, Math.min(10, value)) * 10}%`;
  return (
    <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line/50 pt-3.5">
      {/*
        The scale said "4 → 8 of 10" and nothing on the page had ever
        mentioned a ten. A reader who has just been given a score out of 100
        reasonably assumes this is that score, and it is not: it is how
        convincingly this one requirement reads. Say which, in the label.
      */}
      <p className="text-caption text-ink-muted">
        How convincing this one line looks, out of 10
      </p>
      <div className="flex min-w-[132px] flex-1 items-center gap-2.5">
        <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.09]">
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-accent/30"
            style={{ width: pct(after) }}
          />
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-accent"
            style={{ width: pct(now) }}
          />
        </span>
        <span className="tabular shrink-0 text-caption text-ink-subtle">
          <span className="text-ink">{now}</span>
          <span aria-hidden> → </span>
          <span className="sr-only"> improving to </span>
          <span className="font-semibold text-ink-strong">{after}</span>
          <span className="text-ink-muted"> of 10</span>
        </span>
      </div>
    </div>
  );
}

/** A verbatim line and where it came from. Never paraphrased. */
function Evidence({
  label,
  quote,
  locator,
}: {
  label: string;
  quote: string;
  locator?: string;
}) {
  return (
    <div>
      <p className="microlabel">{label}</p>
      <p className="mt-1.5 text-body leading-relaxed text-ink-strong">
        &ldquo;{quote}&rdquo;
      </p>
      {locator ? (
        <p className="mt-1 text-caption text-ink-subtle">{locator}</p>
      ) : null}
    </div>
  );
}
