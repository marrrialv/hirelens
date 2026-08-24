"use client";

import * as React from "react";
import { useInViewOnce } from "@/components/motion/use-in-view";
import { cn } from "@/lib/utils";

/**
 * The capability bento.
 *
 * The reference's signature composition, measured from it directly: a **six**
 * column grid with a **16px** gap, three cells spanning two columns on the first
 * row and two spanning three on the second. That 2·2·2 / 3·3 rhythm is why the
 * section reads as composed rather than as a card grid — the row change breaks
 * the repetition before it becomes wallpaper.
 *
 * Each cell carries a real capability and a small piece of the product's own
 * output as its illustration, in the same spirit as the rest of this page:
 * the visual *is* the claim, so the copy does not have to describe it.
 *
 * Entrance is staggered on scroll, once, and only on the cells — the heading
 * above arrives with the section. Nothing here loops.
 */

interface Cell {
  title: string;
  detail: string;
  /** 2 = one third of the row, 3 = one half. */
  span: 2 | 3;
  figure: React.ReactNode;
}

export function CapabilityBento() {
  const [ref, inView] = useInViewOnce<HTMLDivElement>({ amount: 0.1 });

  const cells: Cell[] = [
    {
      title: "Every requirement, matched",
      detail:
        "The listing is parsed into its actual requirements, and each one is checked against a line in your CV.",
      span: 2,
      figure: <RequirementFigure />,
    },
    {
      title: "Scored, not guessed",
      detail:
        "Seven weighted dimensions, each with the reasoning attached. No model writes the number.",
      span: 2,
      figure: <ScoreFigure />,
    },
    {
      title: "The gap, in their words",
      detail:
        "What the listing asked for, beside what your CV says — or the stated absence of it.",
      span: 2,
      figure: <GapFigure />,
    },
    {
      title: "A plan, ordered by payoff",
      detail:
        "Changes ranked by modelled points per minute, so the first one is the one worth doing tonight.",
      span: 3,
      figure: <PlanFigure />,
    },
    {
      title: "Rehearsed before it counts",
      detail:
        "The questions this listing invites, and a room to answer them out loud with scored feedback.",
      span: 3,
      figure: <InterviewFigure />,
    },
  ];

  return (
    /*
      `.stack-in`, not an inline opacity transition.

      The first version set `opacity: inView ? 1 : 0` with a CSS transition and
      the cells rendered permanently invisible: React had correctly set the
      inline value to 1, but the *computed* value stayed at 0, because a
      transition does not advance in a tab that is not being rendered. Content
      that needs a transition to run before it can be seen is content that can
      simply not appear.

      `.stack-in` is a keyframe animation with `both` fill on the document
      timeline — it lands on its final frame whether or not anyone watched it —
      and it is the entrance the app routes already use.
    */
    <div ref={ref} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
      {cells.map((cell, i) => (
        <article
          key={cell.title}
          className={cn(
            "panel panel-interactive flex flex-col overflow-hidden p-6",
            cell.span === 2 ? "lg:col-span-2" : "lg:col-span-3",
            inView && "stack-in",
          )}
          style={{ "--stagger-index": i } as React.CSSProperties}
        >
          <h3 className="text-lead font-semibold text-ink-strong">{cell.title}</h3>
          <p className="mt-2 text-body leading-relaxed text-ink-muted">
            {cell.detail}
          </p>
          <div className="mt-6 flex-1">{cell.figure}</div>
        </article>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------- Figures --- */

/*
 * The figures are near-monochrome on purpose.
 *
 * The first version painted the semantic palette at full strength — twelve solid
 * green/amber/red tiles, three saturated bars, a filled violet disc — and five
 * cells of that became a colour chart. Saturated fill is how a *data* surface
 * earns attention when someone is hunting a specific value; nobody reads a
 * marketing figure for its values, so the colour was spending the page's whole
 * attention budget on decoration.
 *
 * These sit in ink at low alpha now, with the accent appearing at most once per
 * figure and the semantic hues gone entirely. The shapes still say what they
 * said — a coverage field is still mostly empty, a score still leans short —
 * and the reference's calm comes from exactly this restraint.
 */

/** Requirements as a coverage field: the shape of a match, not its palette. */
function RequirementFigure() {
  /* 2 = evidenced, 1 = partial, 0 = missing. Only "evidenced" carries a hue. */
  const states = [2, 2, 1, 0, 0, 1, 0, 2, 0, 1, 0, 0];
  return (
    <div className="grid grid-cols-6 gap-1" aria-hidden="true">
      {states.map((state, i) => (
        <span
          key={i}
          className={cn(
            "h-4 rounded-[3px]",
            state === 2
              ? "bg-accent/70"
              : state === 1
                ? "bg-ink/[0.18]"
                : "bg-ink/[0.07]",
          )}
        />
      ))}
    </div>
  );
}

/** The score, as the figure it is. */
function ScoreFigure() {
  const rows: [string, number][] = [
    ["Skills", 21],
    ["Experience", 91],
    ["Evidence", 58],
  ];
  return (
    <div aria-hidden="true">
      <p className="flex items-baseline gap-1">
        <span className="tabular display text-figure-sm leading-none text-ink-strong">
          67
        </span>
        <span className="tabular text-lead text-ink-subtle">/100</span>
      </p>
      <div className="mt-5 space-y-2.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center gap-3">
            <span className="w-[4.5rem] shrink-0 text-caption text-ink-subtle">
              {label}
            </span>
            <span className="h-[3px] flex-1 overflow-hidden rounded-full bg-ink/[0.07]">
              <span
                className="block h-full rounded-full bg-ink/40"
                style={{ width: `${value}%` }}
              />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The two documents, side by side — the core gesture of the product. */
function GapFigure() {
  return (
    <div className="space-y-3.5" aria-hidden="true">
      <div className="border-l border-line-strong pl-3">
        <p className="microlabel">The listing</p>
        <p className="mt-1 text-caption leading-relaxed text-ink">
          &ldquo;Production experience with AWS.&rdquo;
        </p>
      </div>
      <div className="border-l border-ink/25 pl-3">
        <p className="microlabel">Your CV</p>
        <p className="mt-1 text-caption leading-relaxed text-ink-muted">
          No strong evidence found.
        </p>
      </div>
    </div>
  );
}

/** The plan, with the projection moving. */
function PlanFigure() {
  const steps = ["Lead with the outcome", "Name the scale", "Move AWS into a role"];
  return (
    <div className="flex flex-wrap items-end gap-x-10 gap-y-5" aria-hidden="true">
      <div>
        <p className="microlabel">Now</p>
        <p className="tabular display mt-1.5 text-h3 leading-none text-ink-subtle">
          67
        </p>
      </div>
      <div>
        <p className="microlabel">After three changes</p>
        <p className="mt-1.5 flex items-baseline gap-2">
          <span className="tabular display text-h3 leading-none text-ink-strong">
            90
          </span>
          <span className="tabular text-caption font-semibold text-accent">+23</span>
        </p>
      </div>
      <ol className="min-w-[9rem] flex-1 space-y-1.5 border-l border-line pl-4">
        {steps.map((step, i) => (
          <li key={step} className="flex gap-2.5 text-caption text-ink-muted">
            <span className="tabular text-ink-subtle">
              {String(i + 1).padStart(2, "0")}
            </span>
            {step}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The interview room, reduced to its two states. */
function InterviewFigure() {
  return (
    <div className="flex flex-wrap items-center gap-5" aria-hidden="true">
      {/*
        A quiet ring, not a filled violet disc.

        The orb in the product is driven by real microphone amplitude; a static
        shape here only has to suggest it. At full saturation it read as a
        loading spinner, which is the one thing it must not look like.
      */}
      <span className="relative grid size-14 shrink-0 place-items-center rounded-full border border-accent/30">
        <span className="size-6 rounded-full bg-accent/20" />
      </span>
      <div className="min-w-[10rem] flex-1">
        <p className="microlabel">Question 03 / 08</p>
        <p className="mt-1.5 text-body leading-snug text-ink-strong">
          &ldquo;Walk me through where you have demonstrated data modelling.&rdquo;
        </p>
        <div className="mt-3.5 flex gap-1">
          {Array.from({ length: 8 }).map((_, i) => (
            <span
              key={i}
              className={cn(
                "h-[3px] flex-1 rounded-full",
                i < 2 ? "bg-accent/30" : i === 2 ? "bg-accent/75" : "bg-ink/[0.08]",
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
