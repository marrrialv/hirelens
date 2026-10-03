import * as React from "react";
import type { EvidenceRef, MatchStrength, SkillMatchRow } from "@/lib/types";
import { cn, formatPoints } from "@/lib/utils";

/**
 * Every requirement the listing asks for, one line each.
 *
 * ## Why the page needed an index
 *
 * "What's working" quotes the requirements that are proven. "What's costing
 * you" expands the ones that are not. Between them a reader could see the best
 * and the worst of the list and never the list — a preferred requirement that
 * was partly evidenced appeared in neither section, and the only way to learn
 * how many things the listing asked for was to count the cards.
 *
 * This is the whole ledger, as a grouped list in the register of a settings
 * screen: name, one mark for state, the line that evidences it or the listing's
 * own words where nothing does, and what it costs. Nothing here expands; the
 * two sections below carry the detail, and this one carries the shape.
 *
 * ## One line per listing line, not per extracted term
 *
 * The parser decomposes "Strong system design skills, particularly around
 * consistency, idempotency and failure handling" into four requirements, which
 * is right for scoring and wrong for reading — rendered separately that is
 * four "not found" rows for one thing the listing said. Rows that came from the
 * same listing sentence are one entry here, named by their parts, costed by
 * their sum, and marked by their weakest member: a required sentence with one
 * part missing is still not answered.
 *
 * ## Order
 *
 * Required before preferred, because a screen filters on required. Within
 * each, the least evidenced first — the reader is scanning for what is
 * blocking, not for reassurance, and the reassurance is a section of its own.
 */

const STATE_RANK: Record<MatchStrength, number> = {
  missing: 0,
  weak: 1,
  "needs-evidence": 2,
  partial: 3,
  strong: 4,
};

/* The dot is the only colour on the row. A six-pixel mark, never a fill. */
const STATE_DOT: Record<MatchStrength, string> = {
  strong: "bg-positive-fill",
  partial: "bg-caution-fill",
  "needs-evidence": "bg-caution-fill",
  weak: "bg-caution-fill",
  missing: "bg-negative-fill",
};

const STATE_WORD: Record<MatchStrength, string> = {
  strong: "Proven in a job",
  partial: "Mentioned once",
  "needs-evidence": "Listed, not shown",
  weak: "Something similar",
  missing: "Not in your CV",
};

/** The same five states in the tally above the list, where they follow a number. */
const STATE_TALLY: Record<MatchStrength, string> = {
  strong: "proven in a job",
  partial: "mentioned once",
  "needs-evidence": "listed, not shown",
  weak: "something similar",
  missing: "not in your CV",
};

interface Entry {
  key: string;
  parts: { label: string; answered: boolean }[];
  required: boolean;
  state: MatchStrength;
  /**
   * Some parts answered, some not. A grouped line's state is its weakest
   * member, which is right for "is this requirement met" and misleading when
   * the best member has a quote beside it. Mixed groups say so.
   */
  mixed: boolean;
  /** The candidate's line, when any member has one. */
  quote: EvidenceRef | null;
  /** The listing's line, for when none does. */
  listing: string;
  cost: number;
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function group(rows: SkillMatchRow[]): Entry[] {
  const byLine = new Map<string, SkillMatchRow[]>();
  for (const row of rows) {
    const key = row.requirement.quote.trim() || row.canonical;
    byLine.set(key, [...(byLine.get(key) ?? []), row]);
  }
  return [...byLine.entries()].map(([key, members]) => {
    const worst = members.reduce((a, b) => (STATE_RANK[b.match] < STATE_RANK[a.match] ? b : a));
    const best = members.reduce((a, b) => (STATE_RANK[b.match] > STATE_RANK[a.match] ? b : a));
    const quote = best.candidateEvidence[0] ?? best.relatedEvidence[0] ?? null;
    const answered = (m: SkillMatchRow) => m.match === "strong" || m.match === "partial";
    return {
      key,
      parts: members.map((m) => ({ label: capitalise(m.skill), answered: answered(m) })),
      required: members.some((m) => m.importance === "required"),
      state: worst.match,
      mixed: members.some(answered) && !members.every(answered),
      quote,
      listing: key,
      cost: members.reduce((sum, m) => sum + (m.match === "strong" ? 0 : m.pointsLost), 0),
    };
  });
}

/** How many requirements the listing states, after grouping by listing line. */
export function countRequirements(rows: SkillMatchRow[]): number {
  return group(rows).length;
}

export function Requirements({ rows }: { rows: SkillMatchRow[] }) {
  const entries = group(rows).sort((a, b) => {
    if (a.required !== b.required) return a.required ? -1 : 1;
    return STATE_RANK[a.state] - STATE_RANK[b.state];
  });
  if (!entries.length) return null;

  const counts = entries.reduce<Record<MatchStrength, number>>(
    (acc, e) => {
      const state: MatchStrength = e.mixed ? "partial" : e.state;
      return { ...acc, [state]: (acc[state] ?? 0) + 1 };
    },
    { strong: 0, partial: 0, "needs-evidence": 0, weak: 0, missing: 0 },
  );

  return (
    <div>
      {/* The shape of the list, before the list. */}
      <dl className="mb-4 flex flex-wrap gap-x-5 gap-y-1.5">
        {(["strong", "partial", "needs-evidence", "weak", "missing"] as const)
          .filter((state) => counts[state])
          .map((state) => (
            <div key={state} className="flex items-baseline gap-1.5">
              <span
                aria-hidden
                className={cn("size-1.5 shrink-0 translate-y-[-1px] rounded-full", STATE_DOT[state])}
              />
              <dt className="tabular text-caption text-ink-strong">{counts[state]}</dt>
              <dd className="text-caption text-ink-subtle">{STATE_TALLY[state]}</dd>
            </div>
          ))}
      </dl>

      <ul className="grid gap-2">
        {entries.map((e) => (
          <li
            key={e.key}
            className="tile grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 px-4 py-3.5 sm:grid-cols-[auto_220px_minmax(0,1fr)_auto] sm:gap-x-4 sm:px-5"
          >
            <span
              aria-hidden
              className={cn("mt-[9px] size-1.5 shrink-0 rounded-full", e.mixed ? "bg-caution-fill" : STATE_DOT[e.state])}
            />

            <span className="min-w-0">
              {/* Answered parts in full ink, unanswered parts quieter — the
                  split is visible in the name itself. */}
              <span className="block text-body leading-snug">
                {e.parts.map((part, i) => (
                  <React.Fragment key={part.label}>
                    {i ? <span className="text-ink-subtle"> · </span> : null}
                    <span className={part.answered ? "text-ink-strong" : "text-ink-muted"}>
                      {part.label}
                    </span>
                  </React.Fragment>
                ))}
              </span>
              <span className="mt-0.5 block text-meta text-ink-subtle">
                {e.required ? "Required" : "Preferred"} ·{" "}
                {e.mixed
                  ? `${e.parts.filter((p) => p.answered).length} of ${e.parts.length} shown`
                  : STATE_WORD[e.state]}
              </span>
            </span>

            {/*
              The cost sits beside the name on every width. It comes before the
              quote in the DOM because on a phone the grid is three columns and
              the quote takes a full second row — with the cost after it, auto
              placement pushed the number to a third row on the left, under the
              dot. `sm:order-last` puts it back in the fourth column on wider
              screens, and the reading order (name, cost, evidence) is the one a
              screen reader should have anyway.
            */}
            <span
              className={cn(
                "tabular pt-0.5 text-right text-caption sm:order-last",
                e.cost ? "text-ink-muted" : "text-ink-subtle",
              )}
            >
              {e.cost ? (e.cost < 1 ? "<1" : `−${formatPoints(e.cost)}`) : "—"}
            </span>

            {/*
              The candidate's words where there are any; the job's where
              there are not. "No evidence found" repeated down a column says
              nothing seven times — what the job actually asked for is the
              information.
            */}
            <span className="col-span-3 min-w-0 pl-[18px] sm:col-span-1 sm:pl-0">
              {e.quote ? (
                <span className="line-clamp-2 text-caption leading-relaxed text-ink-muted">
                  &ldquo;{e.quote.quote}&rdquo;
                  <span className="text-ink-subtle"> — {e.quote.locator}</span>
                </span>
              ) : (
                <span className="line-clamp-2 text-caption leading-relaxed text-ink-subtle">
                  <span className="text-ink-muted">They ask for:</span> &ldquo;{e.listing}&rdquo;
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
