"use client";

import * as React from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";
import { Panel, Panels } from "./panels";
import { MATCH_LABEL, type AnalysisResult, type SkillMatchRow } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * What is working, and the whole scan in one grid.
 *
 * ## The omission this fixes
 *
 * The analysis showed problems and nothing else. Every panel, every ranked list,
 * every number was a deficit — which is both incomplete and, for a product whose
 * stated purpose is taking anxiety out of job hunting, actively the wrong thing
 * to do to someone.
 *
 * The engine already knows what the CV answers outright, and it knows the exact
 * line that answers it. That is the most reassuring thing available and it was
 * simply not being rendered.
 *
 * ## The map is the proof of work
 *
 * A reader has no way to tell whether "15 requirements" means the product read
 * their CV carefully or guessed. The map shows **every** requirement the listing
 * states, colour-coded by what was found, in one grid — so the scan is visible
 * rather than asserted. Hovering names the state; nothing is hidden behind a
 * count.
 */

/*
 * Colour only. The words come from `MATCH_LABEL`.
 *
 * This held its own copy of all five labels, and two of them had drifted:
 * "Evidenced in a role" against the shared "Proven in a job", and
 * "Evidenced once" against "Mentioned once". So the same requirement was
 * called two different things on two views of the same analysis, and both
 * of the odd ones used "evidenced" — a verb this product does not use,
 * because nobody says it out loud.
 *
 * `MATCH_LABEL` already states why it lives in `types.ts`: the landing
 * page marks up a real CV with these same verdicts, and two copies drift.
 * This was the third.
 */
const STATE_STYLE = {
  strong: { chip: "bg-positive-soft text-positive", dot: "bg-positive-fill" },
  partial: { chip: "bg-caution-soft text-caution", dot: "bg-caution-fill" },
  "needs-evidence": { chip: "bg-caution-soft text-caution", dot: "bg-caution-fill/70" },
  weak: { chip: "bg-caution-soft text-caution", dot: "bg-caution-fill/70" },
  missing: { chip: "bg-negative-soft text-negative", dot: "bg-negative-fill" },
} as const;

export function StrengthsAndMap({ analysis }: { analysis: AnalysisResult }) {
  const reduced = useReducedMotion();

  const strong = React.useMemo(
    () =>
      analysis.skillRows
        .filter((row) => row.match === "strong")
        .sort((a, b) => {
          if (a.importance !== b.importance) return a.importance === "required" ? -1 : 1;
          return b.strengthNow - a.strengthNow;
        }),
    [analysis.skillRows],
  );

  /*
   * Required first, then by how well answered.
   *
   * The map is read as "how did I do", and a reader scans it left to right.
   * Putting the required ones first means the top-left corner is the part that
   * decides whether the application survives a screen.
   */
  const mapped = React.useMemo(
    () =>
      [...analysis.skillRows].sort((a, b) => {
        if (a.importance !== b.importance) return a.importance === "required" ? -1 : 1;
        const rank = { strong: 0, partial: 1, "needs-evidence": 2, weak: 3, missing: 4 };
        return rank[a.match] - rank[b.match];
      }),
    [analysis.skillRows],
  );

  const counts = mapped.reduce<Record<string, number>>((acc, row) => {
    acc[row.match] = (acc[row.match] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <Panels cols={2}>
      <Panel
        label="What is working for you"
        aside={`${strong.length} evidenced outright`}
        footnote={
          strong.length
            ? "Each of these is answered by a line inside a dated role — the form of evidence screening weights most heavily."
            : undefined
        }
      >
        {strong.length ? (
          <ul className="space-y-4">
            {strong.slice(0, 4).map((row, i) => (
              <Proof key={row.canonical} row={row} index={i} reduced={Boolean(reduced)} />
            ))}
            {strong.length > 4 ? (
              <li className="text-caption text-ink-subtle">
                and {strong.length - 4} more evidenced the same way
              </li>
            ) : null}
          </ul>
        ) : (
          <p className="max-w-[46ch] text-body leading-relaxed text-ink-muted">
            No requirement on this job is evidenced by a line inside one of
            your roles yet. That is what the changes below are for — most of them
            move something you have already done into a place a screener reads.
          </p>
        )}
      </Panel>

      <Panel
        label="Every requirement, checked"
        aside={`${mapped.length} of what this job asks for`}
        footnote="Must-haves first. Hover any one for what was found."
      >
        <div className="flex flex-wrap gap-1.5">
          {mapped.map((row, i) => {
            const style = STATE_STYLE[row.match];
            return (
              <motion.span
                key={row.canonical}
                title={`${row.skill} — ${MATCH_LABEL[row.match]}`}
                initial={reduced ? false : { opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  duration: 0.24,
                  ease: [0.4, 0, 0.6, 1],
                  delay: reduced ? 0 : Math.min(i * 0.012, 0.4),
                }}
                className={cn(
                  "inline-flex max-w-full items-center gap-1.5 rounded-pill px-2.5 py-1 text-meta",
                  style.chip,
                  row.importance === "required" && "ring-1 ring-inset ring-current/20",
                )}
              >
                <span className={cn("size-1.5 shrink-0 rounded-full", style.dot)} aria-hidden />
                <span className="truncate">{row.skill}</span>
              </motion.span>
            );
          })}
        </div>

        <dl className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
          {(
            [
              ["strong", "proven"],
              ["partial", "mentioned once"],
              ["needs-evidence", "listed only"],
              ["missing", "not in your CV"],
            ] as const
          )
            .filter(([key]) => counts[key])
            .map(([key, label]) => (
              <div key={key} className="flex items-baseline gap-1.5">
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 shrink-0 translate-y-[-1px] rounded-full",
                    STATE_STYLE[key].dot,
                  )}
                />
                <dt className="tabular text-caption text-ink-strong">{counts[key]}</dt>
                <dd className="text-caption text-ink-subtle">{label}</dd>
              </div>
            ))}
        </dl>
      </Panel>
    </Panels>
  );
}

/**
 * One strength, with the line that proves it.
 *
 * The quote is the point. "Python — evidenced" is a claim the reader has to
 * take on trust; the actual bullet from their own CV, with its locator, is a
 * thing they can go and look at. Every reassurance in this product is quoted
 * for the same reason every criticism is.
 */
function Proof({
  row,
  index,
  reduced,
}: {
  row: SkillMatchRow;
  index: number;
  reduced: boolean;
}) {
  const quote = row.candidateEvidence[0];
  return (
    <motion.li
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.4, 0, 0.6, 1], delay: reduced ? 0 : index * 0.06 }}
    >
      <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span className="text-body text-ink-strong">{row.skill}</span>
        {row.importance === "required" ? (
          <span className="text-caption text-ink-subtle">Required</span>
        ) : null}
      </p>
      {quote ? (
        <p className="mt-1 max-w-[52ch] text-caption leading-relaxed text-ink-muted">
          &ldquo;{quote.quote}&rdquo;
          <span className="text-ink-subtle"> — {quote.locator}</span>
        </p>
      ) : (
        <p className="mt-1 text-caption text-ink-muted">{row.evidence}</p>
      )}
    </motion.li>
  );
}
