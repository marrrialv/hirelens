import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { STAGE_LABEL, hasNamedCompany, type Application, type Stage } from "@/lib/types";
import { Segments } from "@/components/ui/primitives";
import { scoreTextClass } from "@/lib/scoring/tone";
import { cn, relativeTime } from "@/lib/utils";

/**
 * The application list.
 *
 * A list that aligns like a table, rather than a table drawn like one. The
 * previous version was a real `<table>` inside a bordered panel with a header
 * rule, a divider under every row, and a filled pill in the stage column — five
 * kinds of line and fill to present six short fields. On a dashboard that is
 * supposed to answer "where do I stand" at a glance, the chrome was louder than
 * the data.
 *
 * What survives is the alignment, because that is the part a table was actually
 * doing for us: scores read down a column, stages read down a column, and
 * scanning for the weakest application is one eye movement. The grid holds that
 * on desktop and collapses on narrow screens, where a rigid six-column table
 * only ever became a horizontal scrollbar.
 *
 * Rows are `Link`s, not click handlers, so they open in a new tab, work from the
 * keyboard, and get browser affordances for free.
 */

/**
 * Stage as a dot, not a pill.
 *
 * A filled badge in every row put six saturated shapes down the page competing
 * with the score, which is the number that actually ranks these. A 6px dot plus
 * the label carries the same information at a fraction of the weight — and the
 * colour still means what it means everywhere else in the product.
 */
/**
 * The forward pipeline, in order. `rejected` is deliberately absent: it is a
 * terminal state, not a further step, and drawing it as the end of a progress
 * track would say a rejection is what an application progresses *towards*.
 */
const PIPELINE: Stage[] = [
  "saved",
  "preparing",
  "applied",
  "assessment",
  "interview",
  "final",
  "offer",
];

const STAGE_DOT: Record<Stage, string> = {
  saved: "bg-ink-subtle/50",
  preparing: "bg-ink-subtle/50",
  applied: "bg-ink-subtle",
  assessment: "bg-accent",
  interview: "bg-accent",
  final: "bg-accent",
  offer: "bg-positive",
  rejected: "bg-negative/50",
};

// Score colour comes from `scoreTextClass`, which derives from `bandFor` —
// the same function that decides what the score is *called*. This file used to
// band at 80/65, so a 70 was plain here and positive on the analysis page.

export function ApplicationsList({
  applications,
  showNextAction = false,
}: {
  applications: Application[];
  showNextAction?: boolean;
}) {
  const columns = showNextAction
    ? "sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)_5rem_7.5rem_6rem_1rem]"
    : "sm:grid-cols-[minmax(0,1fr)_5rem_7.5rem_6rem_1rem]";

  return (
    <div>
      {/* The column headings sit on the page, not inside a bordered header bar.
          They are labels for the grid below them and nothing more. */}
      <div
        className={cn(
          "hidden gap-4 px-3 pb-4 sm:grid",
          columns,
        )}
      >
        <span className="microlabel">Company &amp; role</span>
        {showNextAction ? <span className="microlabel">Next action</span> : null}
        <span className="microlabel text-right">Strength</span>
        <span className="microlabel">Stage</span>
        <span className="microlabel text-right">Activity</span>
        <span aria-hidden="true" />
      </div>

      <ul className="divide-y divide-line/60">
        {applications.map((application) => (
          <li key={application.id}>
            <Link
              href={`/applications/${application.id}`}
              className={cn(
                "focus-ring group relative grid gap-x-4 gap-y-1.5 rounded-lg px-3 py-3.5",
                "transition-colors duration-150 hover:bg-raised/70",
                columns,
                "sm:items-center",
              )}
            >
              {/*
                A hairline that appears on hover, at the left edge. It marks the
                row you are about to open without moving anything — a row that
                lifts or slides on hover makes a list of eight feel unstable.
              */}
              <span
                aria-hidden="true"
                className="absolute inset-y-1 left-0 w-0.5 origin-top scale-y-0 rounded-full bg-accent transition-transform duration-200 group-hover:scale-y-100"
              />

              {/*
                When the listing never named an employer, the role leads and the
                absence is stated quietly underneath. Rendering the sentinel
                "Unknown company" in the company slot, at the same weight as
                "Spotify", reads as a parsing failure — when in fact the parser
                was right and the pasted text simply had no employer in it.
              */}
              <span className="min-w-0">
                <span className="block truncate text-body font-semibold text-ink-strong">
                  {hasNamedCompany(application.company)
                    ? application.company
                    : application.role}
                </span>
                <span className="mt-0.5 block truncate text-caption text-ink-muted">
                  {hasNamedCompany(application.company) ? (
                    application.role
                  ) : (
                    <span className="text-ink-subtle">Employer not named in the listing</span>
                  )}
                </span>
              </span>

              {showNextAction ? (
                <span className="min-w-0 truncate text-caption text-ink-muted">
                  {application.nextAction ?? "—"}
                </span>
              ) : null}

              <span className="tabular text-caption text-ink-subtle sm:text-right">
                {application.score !== null ? (
                  <span
                    className={cn(
                      "text-body font-semibold",
                      scoreTextClass(application.score),
                    )}
                  >
                    {application.score}
                  </span>
                ) : (
                  <span className="text-ink-subtle">Not scored</span>
                )}
              </span>

              {/*
                Stage, with how far along it is underneath.

                The label alone says where the application *is*; the track says
                how far that is through the process, which is the thing you
                actually want when scanning eight of them. Seven hairlines, the
                reached ones filled — subtle enough to repeat down a list without
                becoming a second score column.
              */}
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-caption text-ink-muted">
                  <span
                    aria-hidden="true"
                    className={cn("size-1.5 shrink-0 rounded-full", STAGE_DOT[application.stage])}
                  />
                  {STAGE_LABEL[application.stage]}
                </span>
                {application.stage !== "rejected" ? (
                  <Segments
                    className="mt-1.5 hidden sm:flex"
                    size="sm"
                    total={PIPELINE.length}
                    current={PIPELINE.indexOf(application.stage)}
                    tone={STAGE_DOT[application.stage]}
                  />
                ) : null}
              </span>

              <span className="whitespace-nowrap text-caption text-ink-subtle sm:text-right">
                {relativeTime(application.updatedAt)}
              </span>

              <ArrowRight
                aria-hidden="true"
                className="hidden size-3.5 text-ink-subtle opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100 sm:block"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
