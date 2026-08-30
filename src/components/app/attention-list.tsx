import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/primitives";
import { STAGE_LABEL } from "@/lib/types";
import type { AttentionRow } from "@/lib/progress";

/**
 * The three applications that need something today, ranked, each with its own
 * action.
 *
 * The dashboard surfaced exactly one — the weakest live application — above a
 * list of six more in creation order. One is too few to plan an evening around;
 * six unranked is a list rather than a recommendation, and creation order is
 * the one ordering guaranteed to carry no information about urgency.
 *
 * Three, because a fourth thing to do today is a fifth thing that will not get
 * done. Each row states why it is here in the terms that put it there — points
 * still on the table, or a stage with someone else's deadline attached.
 */
export function AttentionList({ rows }: { rows: AttentionRow[] }) {
  return (
    <ul className="panel divide-y divide-line/60 overflow-hidden">
      {rows.map((row) => (
        <li
          key={row.applicationId}
          className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-5"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <Link
                href={`/applications/${row.applicationId}`}
                className="focus-ring rounded text-body font-semibold text-ink-strong underline-offset-4 hover:underline"
              >
                {row.company}
              </Link>
              <Badge tone="neutral">{STAGE_LABEL[row.stage]}</Badge>
            </div>
            <p className="mt-0.5 truncate text-caption text-ink-subtle">{row.role}</p>
            <p className="mt-1 text-body leading-relaxed text-ink-muted">
              {row.reason}
            </p>
          </div>

          {/*
            One action per row, and it is the action that reason implies —
            not a generic "view". A row that says nine points are recoverable
            and then offers "Open" has made the reader do the translation.
          */}
          <Link
            href={row.action.href}
            className="focus-ring inline-flex min-h-11 shrink-0 items-center gap-1.5 self-start rounded-pill border border-line px-4 text-body text-ink transition-colors hover:bg-raised sm:self-center"
          >
            {row.action.label}
            <ArrowRight className="size-3.5" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
