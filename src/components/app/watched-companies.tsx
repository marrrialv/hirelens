import { Building2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Input } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import type { JobSearch } from "@/lib/types";
import {
  checkNow,
  setCadence,
  unwatchCompany,
  watchCompany,
} from "@/app/(app)/inbox/watch-actions";

/**
 * The companies whose boards are polled for new roles.
 *
 * ## Why this is company-first
 *
 * Onboarding already asks which employers someone is aiming at, so the first
 * useful version of discovery needs no new input from anybody — the suggestions
 * below are their own answers, handed back. A general keyword search is the
 * obvious next step and a much worse first one: it needs a query language, a
 * relevance model and a way to explain why a result appeared, none of which
 * exist yet.
 *
 * ## Saying what happened, including nothing
 *
 * Every row reports its last run, including the runs that found nothing and the
 * ones that failed. A background feature that only speaks when it succeeds is
 * indistinguishable from one that is broken, and "we couldn't find a public
 * board for this company" is a useful sentence — it tells someone to check the
 * spelling, or that this employer simply is not on one of the three platforms.
 */
export function WatchedCompanies({
  searches,
  suggestions,
}: {
  searches: JobSearch[];
  /** Target companies from onboarding that are not already watched. */
  suggestions: string[];
}) {
  return (
    <div className="space-y-2">
      <div className="tile p-5">
        <form action={watchCompany} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <label
              htmlFor="company"
              className="mb-1.5 block text-caption text-ink-muted"
            >
              Watch a company&rsquo;s job board
            </label>
            <Input
              id="company"
              name="company"
              placeholder="Monzo"
              autoComplete="organization"
              required
            />
          </div>
          <Button type="submit">Watch</Button>
        </form>

        {suggestions.length ? (
          <div className="mt-4">
            <p className="text-caption text-ink-subtle">
              From your target companies
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {suggestions.map((company) => (
                <form key={company} action={watchCompany}>
                  <input type="hidden" name="company" value={company} />
                  <button
                    type="submit"
                    className="rounded-pill border border-line px-3 py-1.5 text-caption text-ink transition-colors hover:border-line-strong hover:bg-raised"
                  >
                    + {company}
                  </button>
                </form>
              ))}
            </div>
          </div>
        ) : null}

        <p className="mt-4 max-w-xl text-caption leading-relaxed text-ink-subtle">
          We read public job-board APIs from Greenhouse, Lever and Ashby — the
          same feeds job boards use. New roles land in your inbox; nothing is
          analysed until you ask.
        </p>
      </div>

      {searches.length ? (
        <div className="tile divide-y divide-line overflow-hidden">
          {searches.map((search) => (
            <SearchRow key={search.id} search={search} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function SearchRow({ search }: { search: JobSearch }) {
  const result = search.lastResult;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sunken text-ink-muted">
            <Building2 className="size-3.5" aria-hidden />
          </span>
          <span className="text-body text-ink-strong">{search.label}</span>
          {search.query.source ? (
            <Badge tone="outline">{search.query.source}</Badge>
          ) : null}
          {search.cadence === "paused" ? <Badge tone="neutral">Paused</Badge> : null}
        </div>

        <p className="mt-1 pl-[38px] text-caption text-ink-subtle">
          {!result ? (
            "Checking now…"
          ) : result.error ? (
            <span className="text-caution">{result.error}</span>
          ) : result.found === 0 ? (
            `No matching roles open · checked ${formatDate(result.at)}`
          ) : (
            `${result.found} matching ${result.found === 1 ? "role" : "roles"}${
              result.added ? `, ${result.added} new` : ", nothing new"
            } · checked ${formatDate(result.at)}`
          )}
        </p>
      </div>

      <div className="flex items-center gap-1">
        <form action={checkNow}>
          <input type="hidden" name="id" value={search.id} />
          <Button type="submit" size="sm" variant="ghost" title="Check now">
            <RefreshCw className="size-3.5" aria-hidden />
            Check
          </Button>
        </form>

        <form action={setCadence}>
          <input type="hidden" name="id" value={search.id} />
          <input
            type="hidden"
            name="cadence"
            value={search.cadence === "paused" ? "daily" : "paused"}
          />
          <Button type="submit" size="sm" variant="ghost">
            {search.cadence === "paused" ? "Resume" : "Pause"}
          </Button>
        </form>

        <form action={unwatchCompany}>
          <input type="hidden" name="id" value={search.id} />
          <Button type="submit" size="sm" variant="ghost">
            Remove
          </Button>
        </form>
      </div>
    </div>
  );
}
