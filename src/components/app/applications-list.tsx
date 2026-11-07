import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { STAGE_LABEL, hasNamedCompany, type Application, type Stage } from "@/lib/types";
import type { Readiness } from "@/lib/readiness";
import { ReadinessDots } from "@/components/app/readiness";
import { ScoreRing } from "@/components/ui/score-ring";
import { cn, relativeTime } from "@/lib/utils";

/**
 * The application list, as rows of an app.
 *
 * One row shape at every width: the score as a ring on the left, the
 * company and role, the four readiness dots, the stage as a quiet pill,
 * and a chevron. It was a six-column table that aligned well on a desktop
 * and collapsed into a stack of unlabelled fragments on a phone; a row that
 * is the same object at 390 and at 1440 is what makes the list feel like
 * the same product on both.
 *
 * The ring carries the verdict before the number is read, so a list of
 * eight is eight shapes to compare rather than a column of figures. The
 * readiness dots answer "what is left to do on this one" without a click —
 * see \`lib/readiness.ts\`.
 *
 * Rows are \`Link\`s, not click handlers, so they open in a new tab, work
 * from the keyboard, and get browser affordances for free.
 */

const STAGE_TONE: Record<Stage, string> = {
  saved: "bg-raised text-ink-muted",
  preparing: "bg-raised text-ink-muted",
  applied: "bg-raised text-ink",
  assessment: "bg-accent-soft text-accent",
  interview: "bg-accent-soft text-accent",
  final: "bg-accent-soft text-accent",
  offer: "bg-positive-soft text-positive",
  rejected: "bg-raised text-ink-subtle",
};

export function ApplicationsList({
  applications,
  readiness,
  showNextAction = false,
}: {
  applications: Application[];
  /** Readiness per application id, when the caller has it. */
  readiness?: Map<string, Readiness>;
  showNextAction?: boolean;
}) {
  return (
    /*
      A register, not a stack of cards.

      Each row was a bordered tile with 8px of air around it, which says
      "these are twelve separate objects". They are twelve rows of one
      table — the same job, read down a column — so they share a hairline
      and nothing else. It also buys back about 100px of height on a
      phone, which is two more rows visible before a scroll.
    */
    <ul className="register">
      {applications.map((application) => {
        const named = hasNamedCompany(application.company);
        const r = readiness?.get(application.id);
        return (
          <li key={application.id} className="min-w-0">
            <Link
              href={`/applications/${application.id}`}
              className="focus-ring group flex items-center gap-3 px-3 py-3 transition-colors duration-150 [@media(hover:hover)]:hover:bg-ink/[0.035] active:bg-ink/[0.06] active:duration-[var(--dur-instant)] sm:gap-4 sm:px-4"
            >
              {application.score !== null ? (
                <ScoreRing score={application.score} size={44} />
              ) : (
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-raised text-caption text-ink-subtle" aria-label="Not scored">
                  —
                </span>
              )}

              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-semibold text-ink-strong">
                  {named ? application.company : application.role}
                </span>
                <span className="block truncate text-caption text-ink-muted">
                  {named ? application.role : <span className="text-ink-subtle">Employer not named in the listing</span>}
                </span>
                {r ? (
                  <ReadinessDots readiness={r} className="mt-1.5" />
                ) : showNextAction && application.nextAction ? (
                  <span className="mt-1 block truncate text-caption text-ink-muted">{application.nextAction}</span>
                ) : null}
              </span>

              <span className="hidden shrink-0 text-caption text-ink-subtle md:block">{relativeTime(application.updatedAt)}</span>
              <span className={cn("shrink-0 rounded-pill px-2.5 py-0.5 text-caption font-medium", STAGE_TONE[application.stage])}>
                {STAGE_LABEL[application.stage]}
              </span>
              <ChevronRight
                aria-hidden="true"
                className="hidden size-4 shrink-0 text-ink-subtle transition-transform duration-[var(--dur-react)] ease-[var(--ease-snap)] sm:block [@media(hover:hover)]:group-hover:translate-x-0.5"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
