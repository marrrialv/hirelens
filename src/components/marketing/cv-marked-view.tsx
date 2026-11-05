"use client";

import * as React from "react";
import { Check, Minus, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A real CV, with the engine's verdicts pinned to the lines they came from.
 *
 * The page had been claiming "every point has a line behind it" for its
 * whole length without ever showing a CV. Every other section shows the
 * product's *output* — scores, requirement rows, quoted fragments — and
 * none of them show the thing the reader is actually bringing. So the
 * claim had to be taken on trust, which is the one thing this product
 * says you should never have to do.
 *
 * Everything here is one real analysis. The lines are the fixture CV
 * verbatim; the verdicts, the words for them and the point costs are what
 * the scoring engine returned for it. Nothing is written by hand, which is
 * why selecting a finding can highlight an exact line number: the server
 * resolved each locator against the document before this ever rendered.
 */

export type MarkState = "strong" | "needs-evidence" | "missing";

export interface Mark {
  id: string;
  /** The requirement, as the listing worded it. */
  skill: string;
  state: MarkState;
  /** Index into `lines`, or null when nothing in the CV matches. */
  line: number | null;
  /** Points this is costing right now, already rounded. */
  cost: number;
  /** What is specifically absent. Empty for a row that is already proved. */
  note: string;
  /** Where the quote came from, for a proved row. */
  where: string | null;
  label: string;
}

const TONE: Record<MarkState, { chip: string; dot: string; rail: string; wash: string; icon: typeof Check }> = {
  strong: {
    chip: "bg-positive-soft text-positive",
    dot: "bg-positive-fill",
    rail: "bg-positive-fill",
    wash: "bg-positive-fill/[0.07]",
    icon: Check,
  },
  "needs-evidence": {
    chip: "bg-caution-soft text-caution",
    dot: "bg-caution-fill",
    rail: "bg-caution-fill",
    wash: "bg-caution-fill/[0.09]",
    icon: Minus,
  },
  missing: {
    chip: "bg-negative-soft text-negative",
    dot: "bg-negative-fill",
    rail: "bg-negative-fill",
    wash: "bg-negative-fill/[0.07]",
    icon: X,
  },
};

export function CvMarkedView({ lines, marks }: { lines: string[]; marks: Mark[] }) {
  const [activeId, setActiveId] = React.useState(
    /* Opens on the finding that makes the point: a skill claimed in the
       list and proved nowhere. It is the one a reader has in their own CV. */
    marks.find((m) => m.state === "needs-evidence")?.id ?? marks[0]?.id ?? "",
  );
  const active = marks.find((m) => m.id === activeId) ?? marks[0];

  /* Every mark sitting on a given line, so a line can be clicked back. */
  const byLine = React.useMemo(() => {
    const map = new Map<number, Mark[]>();
    for (const m of marks) if (m.line !== null) map.set(m.line, [...(map.get(m.line) ?? []), m]);
    return map;
  }, [marks]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start lg:gap-5">
      {/* ---------------------------------------------------- The document --- */}
      <div className="panel min-w-0 overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b border-line bg-raised/60 px-4 py-2.5 sm:px-5">
          <span className="flex gap-1.5" aria-hidden>
            {["bg-ink/15", "bg-ink/15", "bg-ink/15"].map((c, i) => (
              <span key={i} className={cn("size-2 rounded-full", c)} />
            ))}
          </span>
          <p className="truncate text-caption text-ink-subtle">priya-natarajan-cv.pdf</p>
        </div>

        <ol className="min-w-0 px-4 py-5 sm:px-6 sm:py-6">
          {lines.map((raw, i) => {
            const here = byLine.get(i) ?? [];
            const isActive = active?.line === i;
            const tone = here.length ? TONE[here[0].state] : null;
            const text = raw.trim();
            const isBullet = text.startsWith("-");
            const isHeading = /^[A-Z][A-Z ]+$/.test(text);
            const isName = i === 0;

            if (!text) return <li key={i} className="h-3" aria-hidden />;

            const body = (
              <>
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-y-0 left-0 w-[3px] rounded-full transition-opacity duration-200",
                    tone ? tone.rail : "bg-transparent",
                    isActive ? "opacity-100" : tone ? "opacity-0 group-hover/line:opacity-45" : "opacity-0",
                  )}
                />
                <span
                  className={cn(
                    "block",
                    isName && "text-h3 font-semibold text-ink-strong",
                    isHeading && "microlabel pt-2 text-ink-subtle",
                    !isName && !isHeading && "text-caption leading-relaxed",
                    !isName && !isHeading && (isActive ? "text-ink-strong" : "text-ink-muted"),
                    isBullet && "pl-3 -indent-3",
                  )}
                >
                  {text}
                </span>
              </>
            );

            /* A line the engine cited is a control; the rest is just paper. */
            return (
              <li key={i} className="relative min-w-0">
                {here.length ? (
                  <button
                    type="button"
                    onClick={() => setActiveId(here[0].id)}
                    aria-pressed={isActive}
                    className={cn(
                      "group/line focus-ring relative block w-full rounded-lg py-1 pl-3 pr-2 text-left transition-colors duration-200",
                      isActive ? tone!.wash : "hover:bg-ink/[0.025]",
                    )}
                  >
                    {body}
                  </button>
                ) : (
                  <div className="relative py-1 pl-3 pr-2">{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* ----------------------------------------------------- The verdicts --- */}
      <div className="grid min-w-0 gap-3">
        <ul className="grid min-w-0 gap-1.5">
          {marks.map((m) => {
            const tone = TONE[m.state];
            const Icon = tone.icon;
            const on = m.id === active?.id;
            return (
              <li key={m.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveId(m.id)}
                  aria-pressed={on}
                  className={cn(
                    "focus-ring flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all duration-200",
                    on
                      ? "bg-surface shadow-card ring-1 ring-ink/[0.06]"
                      : "hover:bg-surface/70",
                  )}
                >
                  <span className={cn("grid size-5 shrink-0 place-items-center rounded-full", tone.chip)} aria-hidden>
                    <Icon className="size-3" strokeWidth={3} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-body font-medium text-ink-strong">{m.skill}</span>
                  <span
                    className={cn(
                      "hidden shrink-0 rounded-pill px-2 py-0.5 text-meta font-medium sm:inline",
                      tone.chip,
                    )}
                  >
                    {m.label}
                  </span>
                  <span
                    className={cn(
                      "tabular w-10 shrink-0 text-right text-caption",
                      m.cost > 0 ? "text-ink" : "text-ink-subtle",
                    )}
                  >
                    {m.cost > 0 ? `−${m.cost}` : "—"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {/* What the selected verdict means, in the engine's own words. */}
        {active ? (
          <div className="tile px-4 py-4">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={cn("rounded-pill px-2 py-0.5 text-meta font-medium", TONE[active.state].chip)}>
                {active.label}
              </span>
              <span className="text-caption text-ink-subtle">
                {active.line === null
                  ? "Nothing in this CV matches it."
                  : active.where
                    ? active.where
                    : `Line ${active.line + 1}, highlighted on the left`}
              </span>
            </p>
            <p className="mt-2 text-body leading-relaxed text-ink">
              {active.state === "strong"
                ? "Proved. The highlighted line is doing the work — nothing to change here."
                : active.note}
            </p>
            {active.state === "missing" ? (
              <p className="mt-1.5 text-caption leading-relaxed text-ink-subtle">
                No rewrite fixes this one. Better wording cannot create experience
                you have not had, and we will not pretend otherwise.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
