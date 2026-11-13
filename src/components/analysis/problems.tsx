"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { DURATION, EASE_SNAP } from "@/lib/motion";
import { ChevronDown, Plus } from "lucide-react";
import { InsetGroup, InsetRow, PointsBadge, StateDot } from "./inset-list";
import { STATE_LABEL, type Finding } from "@/lib/analysis/findings";
import { cn, formatPoints } from "@/lib/utils";

/**
 * Your three biggest problems, each laid out across the page rather than down it.
 *
 * ## The composition
 *
 * A finding is four facts — *what is short*, *what your CV has*, *what it
 * costs*, *what to do* — and they were stacked, so the reader met them one at a
 * time and had to reassemble the argument themselves.
 *
 * On a wide screen they now sit side by side, which is the shape of the thought:
 * you read left to right and the sentence completes. The listing's own words sit
 * directly beside your CV's own words, which is the single comparison this
 * product exists to make and the one place a column layout was actively hiding
 * it.
 *
 * Collapsed to one column below `lg`, in the same order.
 *
 * ## Why exactly three
 *
 * Eight rows is a list you scan and then feel vaguely bad about. Three, given
 * room and ranked, reads as a verdict — *these are the three things costing you
 * this job*. The remainder is real, honestly counted, and one disclosure away as
 * a compact inset list, because a reader who has asked to see everything wants
 * density rather than air.
 */

const TONE: Record<Finding["state"], "negative" | "caution" | "positive"> = {
  missing: "negative",
  weak: "caution",
  claimed: "caution",
  partial: "caution",
};

export function Problems({
  findings,
  evidenced,
  requirements,
}: {
  /** Already ranked by impact. */
  findings: Finding[];
  evidenced: number;
  requirements: number;
}) {
  const [showRest, setShowRest] = React.useState(false);
  const reduced = useReducedMotion();

  const top = findings.slice(0, 3);
  const rest = findings.slice(3);

  if (!findings.length) {
    return (
      <p className="text-lead leading-relaxed text-ink-muted">
        Nothing is working against this application. Your CV covers all{" "}
        <span className="tabular text-ink-strong">{requirements}</span> things this
        job asks for.
      </p>
    );
  }

  return (
    <div>
      <div className="grid gap-2">
        {top.map((finding, i) => (
          <ProblemRow key={finding.id} finding={finding} rank={i + 1} />
        ))}
      </div>

      {rest.length ? (
        <div className="mt-6">
          <button
            type="button"
            onClick={() => setShowRest((v) => !v)}
            aria-expanded={showRest}
            className={cn(
              "focus-ring inline-flex items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-4 text-body text-ink-muted",
              "transition-colors duration-[var(--dur-react)] ease-[var(--ease-out)]",
              "hover:text-ink-strong active:opacity-70",
            )}
          >
            <span className="grid size-7 place-items-center rounded-full bg-sunken/70">
              <Plus
                className={cn(
                  "size-3.5 transition-transform duration-[var(--dur-fast)] ease-[var(--ease-out)]",
                  showRest && "rotate-45",
                )}
                aria-hidden
              />
            </span>
            {showRest
              ? "Hide the rest"
              : `${rest.length} more ${rest.length === 1 ? "requirement falls" : "requirements fall"} short`}
          </button>

          <AnimatePresence initial={false}>
            {showRest ? (
              <motion.div
                initial={reduced ? false : { height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={
                  reduced ? { duration: 0 } : { duration: DURATION.fast, ease: EASE_SNAP }
                }
                className="overflow-hidden"
              >
                <div className="pt-4">
                  <InsetGroup
                    footnote={
                      <>
                        A number means points you can win back by rewriting
                        something already true of you. Rows without one cannot
                        be fixed by wording — you cannot write your way into
                        experience you have not had.
                        {evidenced > 0 ? (
                          <>
                            {" "}
                            <span className="tabular text-ink-muted">{evidenced}</span>{" "}
                            {evidenced === 1 ? "thing is" : "things are"} already
                            covered, so {evidenced === 1 ? "it is" : "they are"} not
                            listed here.
                          </>
                        ) : null}
                      </>
                    }
                  >
                    {rest.map((finding, i) => (
                      <InsetRow
                        key={finding.id}
                        first={i === 0}
                        leading={<StateDot tone={TONE[finding.state]} />}
                        title={finding.title}
                        subtitle={STATE_LABEL[finding.state]}
                        trailing={
                          <PointsBadge points={finding.points} cost={finding.cost} />
                        }
                      >
                        <Detail finding={finding} />
                      </InsetRow>
                    ))}
                  </InsetGroup>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      ) : null}
    </div>
  );
}

/**
 * One finding, on one row, with no box inside a box.
 *
 * ## What was wrong
 *
 * The row was a white card, inside a grey-divided group, containing two grey
 * quote boxes, above a grey strip carrying the fix. Four nested surfaces to
 * present one finding — and on a page of three, twelve. That is what made it
 * read as clutter: not the amount of information, but the amount of *drawing*
 * around it.
 *
 * ## What replaced it
 *
 * One surface. The comparison is set as two labelled columns separated by a
 * single vertical hairline, with no fills at all — alignment and a rule do the
 * work that four rounded rectangles were doing. The fix sits inline beneath,
 * with no strip behind it.
 *
 * The rank numeral, the state and the points are the only things that carry any
 * weight, because they are the only things a reader scans by.
 */
function ProblemRow({ finding, rank }: { finding: Finding; rank: number }) {
  const reduced = useReducedMotion();
  const [open, setOpen] = React.useState(false);

  return (
    <article className="tile px-5 py-6 sm:px-6 sm:py-6">
      {/* Header: rank, requirement, state — and what it costs, right-aligned. */}
      <header className="flex items-start gap-4">
        <span
          aria-hidden
          className="tabular display mt-1 w-6 shrink-0 text-h3 leading-none text-ink/[0.18]"
        >
          {rank}
        </span>

        <div className="min-w-0 flex-1">
          <h3 className="text-h3 font-normal leading-snug text-ink-strong">
            {finding.title}
          </h3>
          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-caption text-ink-muted">
            <StateDot tone={TONE[finding.state]} />
            {STATE_LABEL[finding.state]}
            {finding.required ? (
              <>
                <span aria-hidden className="text-ink-subtle">·</span>
                <span>Required</span>
              </>
            ) : null}
          </p>
        </div>

        <div className="shrink-0 text-right">
          {finding.points > 0 ? (
            <>
              <p className="tabular display text-h2 leading-none text-ink-strong">
                +{formatPoints(finding.points)}
              </p>
              <p className="mt-1.5 text-caption text-ink-subtle">
                points{finding.minutes ? ` · ${finding.minutes}m` : ""}
              </p>
            </>
          ) : finding.cost > 0 ? (
            /*
             * What it costs, when nothing can be written to recover it.
             *
             * This slot read "No modelled remedy" — which is true and reads
             * exactly backwards: the requirements a candidate most obviously
             * fails appeared to be the ones that mattered least. The cost is
             * the honest answer to "how significant is this?", and stating it
             * alongside the fact that no rewrite recovers it is what lets
             * someone decide whether to apply anyway.
             */
            <>
              <p className="tabular display text-h2 leading-none text-ink-strong">
                {finding.cost < 1 ? "<1" : <>&minus;{formatPoints(finding.cost)}</>}
              </p>
              <p className="mt-1.5 max-w-[7.5rem] text-caption leading-snug text-ink-subtle">
                points, and no rewrite recovers them
              </p>
            </>
          ) : (
            <p className="max-w-[7rem] text-caption leading-snug text-ink-subtle">
              No fix by wording
            </p>
          )}
        </div>
      </header>

      {/*
        The comparison: two columns, one hairline, no fills.

        This is the single most important object on the page — the job's own
        words against the CV's own words — and it was previously two grey boxes
        stacked inside a third surface. Side by side with a rule between them,
        the reader compares by moving their eye sideways, which is the gesture
        the comparison actually is.
      */}
      <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-5 sm:pl-10 md:grid-cols-2 md:divide-x md:divide-line/70">
        <Side
          label="They ask for"
          text={finding.listing?.quote ?? finding.title}
          locator={finding.listing?.locator}
        />
        <Side
          className="md:pl-8"
          label="Your CV"
          text={finding.cv?.quote ?? finding.cvSummary ?? "Nothing addresses this."}
          locator={finding.cv?.locator}
          muted={!finding.cv}
        />
      </div>

      {/* The fix, inline. No strip, no second surface. */}
      <div className="mt-6 sm:pl-10">
        <p className="text-caption text-ink-subtle">What to do</p>
        <p
          className={cn(
            "mt-1.5 max-w-[68ch] text-body leading-relaxed text-ink",
            !open && "line-clamp-2",
          )}
        >
          {finding.fix}
        </p>

        <AnimatePresence initial={false}>
          {open && finding.reading ? (
            <motion.div
              initial={reduced ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
              transition={
                reduced ? { duration: 0 } : { duration: DURATION.fast, ease: EASE_SNAP }
              }
              className="overflow-hidden"
            >
              <div className="pt-5">
                <p className="text-caption text-ink-subtle">How that reads</p>
                <p className="mt-1.5 max-w-[68ch] text-body leading-relaxed text-ink-muted">
                  {finding.reading}
                </p>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {finding.reading ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            /*
              The evidence disclosure, sized for a thumb.

              This was 20px tall — the height of its own text — and it is the
              control that opens the reasoning behind a finding, which is the
              most-used interaction on the page. `min-h-11` with a negative top
              margin keeps the visual gap the desktop layout was tuned for
              while giving the phone a 44px row.
            */
            className={cn(
              "focus-ring -mb-2 mt-1 inline-flex min-h-11 items-center gap-1.5 rounded text-caption text-accent sm:-mb-0 sm:mt-3 sm:min-h-0",
              "transition-opacity duration-[var(--dur-react)] hover:opacity-70 active:opacity-50",
            )}
          >
            {open ? "Less" : "Why this matters"}
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform duration-[var(--dur-fast)] ease-[var(--ease-out)]",
                open && "rotate-180",
              )}
              aria-hidden
            />
          </button>
        ) : null}
      </div>
    </article>
  );
}

/**
 * One side of the comparison.
 *
 * A label, the words, and where they came from. No surface behind it — the
 * hairline between the two columns is the only separation, and it is enough
 * because the two sides are aligned to the same baseline and the same measure.
 *
 * Both sides get identical treatment. Giving the listing more weight than the
 * CV would editorialise a comparison that is supposed to be flat.
 */
function Side({
  label,
  text,
  locator,
  muted = false,
  className,
}: {
  label: string;
  text: string;
  locator?: string;
  muted?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-caption text-ink-subtle">{label}</p>
      <p
        className={cn(
          "mt-1.5 text-body leading-relaxed",
          muted ? "text-ink-muted" : "text-ink-strong",
        )}
      >
        {text}
      </p>
      {locator ? (
        <p className="mt-1.5 text-caption text-ink-subtle">{locator}</p>
      ) : null}
    </div>
  );
}

/** The compact form, for the disclosed remainder. */
function Detail({ finding }: { finding: Finding }) {
  return (
    <div className="space-y-3">
      <Side
        label="They ask for"
        text={finding.listing?.quote ?? finding.title}
        locator={finding.listing?.locator}
      />
      <Side
        label="Your CV"
        text={finding.cv?.quote ?? finding.cvSummary ?? "Nothing addresses this."}
        locator={finding.cv?.locator}
        muted={!finding.cv}
      />
      <div>
        <p className="text-caption text-ink-subtle">What to do</p>
        <p className="mt-1.5 max-w-[62ch] text-body leading-relaxed text-ink">
          {finding.fix}
        </p>
      </div>
    </div>
  );
}
