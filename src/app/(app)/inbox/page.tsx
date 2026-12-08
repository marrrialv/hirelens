import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Check, Inbox as InboxIcon, Minus, Puzzle } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listLeads, listSearches } from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { AppCard } from "@/components/ui/app-card";
import { Reveal } from "@/components/motion/reveal";
import { cn, formatDate } from "@/lib/utils";
import { BAND_LABEL, type JobLead } from "@/lib/types";
import { readCv } from "@/lib/parsing/read-cv";
import { rankLeads, type LeadFit, type RadarOrder } from "@/lib/radar";
import { scoreFillClass, scoreTextClass } from "@/lib/scoring/tone";
import { WatchedCompanies } from "@/components/app/watched-companies";
import { dismissLead, removeLead, restoreLead } from "./actions";

export const metadata: Metadata = { title: "Inbox" };

/**
 * Jobs that have arrived but have not been analysed.
 *
 * ## Why this screen exists
 *
 * Before it, every route into the product ended in an analysis: paste a
 * listing, wait, get a score. That is right for one job somebody chose to look
 * at, and wrong for everything that arrives without being asked for — a page
 * captured on the way past, and later a saved search returning twenty overnight.
 * Those need somewhere to wait.
 *
 * The screen is therefore a queue, not a library. Its job is to be emptied. Two
 * actions per row and nothing else: analyse it, or say no.
 *
 * ## Analysing is still an explicit act
 *
 * Nothing here is analysed automatically. An analysis costs a model call and,
 * on the free plan, a month's allowance — spending that on something the user
 * merely walked past would be taking a decision that is theirs. So the button
 * goes to the ordinary analyse screen with the text already in it.
 *
 * ## But every job arrives scored
 *
 * The deterministic engine costs nothing to run, so each waiting job is
 * scored against the CV before anyone decides (src/lib/radar.ts) — the same
 * number its X-Ray will open with — and the queue is ranked by it. Deciding
 * what to spend an analysis on is the whole job of this screen, and a fit
 * score with its reasons is what that decision needs.
 */

/** Ranking reads every listing; a long-neglected inbox is capped, and says so. */
const MAX_RANKED = 100;
export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; sort?: string }>;
}) {
  const user = await requireUser();
  const { view, sort } = await searchParams;
  const dismissed = view === "dismissed";
  const order: RadarOrder = dismissed || sort === "newest" ? "newest" : "fit";

  const [allLeads, searches] = await Promise.all([
    listLeads(user.id, dismissed ? ["dismissed"] : ["new"]),
    listSearches(user.id),
  ]);

  /* Newest first from the store; the cap keeps the most recent. */
  const leads = allLeads.slice(0, MAX_RANKED);
  const cv = user.cv ? readCv(user.cv) : null;
  const rows: { lead: JobLead; fit: LeadFit | null }[] = cv
    ? rankLeads(leads, cv, order)
    : leads.map((lead) => ({ lead, fit: null }));

  /*
   * Target companies from onboarding that are not already watched.
   *
   * The whole argument for company-first discovery is that the answer is
   * already on file — so the suggestions are the person's own words handed
   * back, not a list somebody guessed.
   */
  const watched = new Set(searches.map((search) => search.label.toLowerCase()));
  const suggestions = (user.profile?.targetCompanies ?? [])
    .filter((company) => company.trim() && !watched.has(company.trim().toLowerCase()))
    .slice(0, 8);

  return (
    <div className="container stagger max-w-3xl py-6 sm:py-12 lg:py-16">
      <PageHeader
        eyebrow="Found for you"
        title="Job Matches"
        description={
          dismissed
            ? "Jobs you said no to. Capturing one again brings it back here."
            : "Roles found on the companies you watch, and jobs you've sent from your browser."
        }
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href={dismissed ? "/inbox" : "/inbox?view=dismissed"}>
              {dismissed ? "Back to inbox" : "Dismissed"}
            </Link>
          </Button>
        }
      />

      {!dismissed ? (
        <AppCard
          tint="mint"
          icon={Building2}
          title="Companies you watch"
          description="New roles on their boards land in your inbox, scored against your CV."
          className="mb-5"
        >
          <WatchedCompanies searches={searches} suggestions={suggestions} />
        </AppCard>
      ) : null}

      <AppCard
        icon={InboxIcon}
        title={dismissed ? "Dismissed" : "Waiting for you"}
        note={allLeads.length ? `${allLeads.length}` : undefined}
        description={
          !dismissed && leads.length
            ? cv
              ? "Each job is scored against your CV the way its X-Ray will score it. Scoring is free; an analysis is only used when you open one."
              : "Add your CV and each job here is scored against it, free, before you decide."
            : undefined
        }
        action={!dismissed && cv && leads.length > 1 ? <OrderSwitch order={order} /> : undefined}
      >
      {leads.length === 0 ? (
        dismissed ? (
          <EmptyState
            title="Nothing dismissed."
            description="Jobs you turn down will collect here."
            icon={<InboxIcon className="size-5" aria-hidden />}
            action={
              <Button asChild variant="secondary">
                <Link href="/inbox">Back to inbox</Link>
              </Button>
            }
          />
        ) : (
          <EmptyState
            title={
              searches.length
                ? "Nothing waiting yet."
                : "Your inbox is empty."
            }
            description={
              searches.length
                ? "We're watching the companies above and will drop new roles here as they appear. You can also send a job from any page with the browser extension."
                : "Follow a company above, or install our browser add-on and send any job page here in one click. That includes job sites that block us from reading them directly."
            }
            icon={<Puzzle className="size-5" aria-hidden />}
            action={
              <div className="flex flex-wrap gap-3">
                <Button asChild>
                  <Link href="/settings#devices">Set up the extension</Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/analyze">Paste a job instead</Link>
                </Button>
              </div>
            }
          />
        )
      ) : (
        <>
          <ul className="grid gap-2">
            {rows.map(({ lead, fit }, index) => (
              <li key={lead.id}>
                <Reveal delay={Math.min(index * 0.04, 0.24)}>
                  <LeadRow lead={lead} fit={fit} dismissed={dismissed} />
                </Reveal>
              </li>
            ))}
          </ul>
          {allLeads.length > leads.length ? (
            <p className="mt-3 text-caption text-ink-subtle">
              Showing the {leads.length} newest of {allLeads.length}. Clear some to see the rest.
            </p>
          ) : null}
        </>
      )}
      </AppCard>
    </div>
  );
}

function OrderSwitch({ order }: { order: RadarOrder }) {
  const option = (value: RadarOrder, label: string, href: string) => (
    <Link
      href={href}
      aria-current={order === value ? "true" : undefined}
      className={cn(
        "focus-ring rounded-lg px-2.5 py-1 text-caption font-semibold transition-colors",
        order === value ? "bg-surface text-ink-strong shadow-card" : "text-ink-muted hover:text-ink",
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Order" className="inline-flex rounded-xl bg-ink/[0.05] p-0.5">
      {option("fit", "Best fit", "/inbox")}
      {option("newest", "Newest", "/inbox?sort=newest")}
    </nav>
  );
}

/**
 * The fit, beside the role: the X-Ray's number and band, and the reasons in
 * the listing's own words. A lead the X-Ray would refuse says so instead of
 * carrying a number made from nothing.
 */
function FitScore({ fit }: { fit: LeadFit }) {
  if (fit.score === null || !fit.band) {
    return <p className="shrink-0 text-caption font-semibold text-ink-muted">No score</p>;
  }
  return (
    <div className="w-24 shrink-0 text-right sm:w-auto sm:min-w-24">
      <p className="flex items-baseline justify-end gap-1">
        <span className={cn("tabular display text-[1.75rem] leading-none", scoreTextClass(fit.score))}>{fit.score}</span>
        <span className="tabular text-caption text-ink-subtle">/100</span>
      </p>
      <div className="ml-auto mt-2 h-1 w-24 overflow-hidden rounded-full bg-line" aria-hidden>
        <div className={cn("h-full rounded-full", scoreFillClass(fit.score))} style={{ width: `${fit.score}%` }} />
      </div>
      <p className="mt-1.5 text-[0.75rem] font-semibold leading-snug text-ink sm:whitespace-nowrap">{BAND_LABEL[fit.band]}</p>
    </div>
  );
}

function FitReasons({ fit }: { fit: LeadFit }) {
  if (fit.score === null) {
    return (
      <p className="mt-3 flex gap-2 text-caption leading-relaxed text-ink-muted">
        <Minus className="mt-1 size-3.5 shrink-0 text-ink-subtle" aria-hidden />
        Too little of the listing was captured to score it. Paste in the rest when you analyse it.
      </p>
    );
  }
  if (!fit.required.total) return null;
  const none = fit.required.shown === 0;
  const skills = fit.required.total === 1 ? "skill" : "skills";
  return (
    <ul className="mt-3 space-y-1 text-caption leading-relaxed">
      <li className={cn("flex gap-2", none ? "text-ink-muted" : "text-ink")}>
        {none ? (
          <Minus className="mt-1 size-3.5 shrink-0 text-ink-subtle" aria-hidden />
        ) : (
          <Check className="mt-1 size-3.5 shrink-0 text-positive" aria-hidden />
        )}
        {/* The X-Ray's own sentence and count, so the two screens agree. */}
        <span>
          {none ? (
            <>
              Your CV proves <span className="font-semibold text-ink">none of the {fit.required.total}</span> {skills} it requires
            </>
          ) : (
            <>
              Your CV proves{" "}
              <span className="font-semibold">
                {fit.required.shown} of the {fit.required.total}
              </span>{" "}
              {skills} it requires{fit.shows.length ? `: ${fit.shows.join(", ")}` : ""}
            </>
          )}
        </span>
      </li>
      {fit.missing.length ? (
        <li className="flex gap-2 text-ink-muted">
          <Minus className="mt-1 size-3.5 shrink-0 text-negative" aria-hidden />
          <span>
            <span className="font-semibold text-ink">Not in your CV:</span> {fit.missing.join(", ")}
          </span>
        </li>
      ) : null}
    </ul>
  );
}

function LeadRow({ lead, fit, dismissed }: { lead: JobLead; fit: LeadFit | null; dismissed: boolean }) {
  const role = lead.role?.trim() || lead.data.title?.trim() || "Untitled role";
  const company = lead.company?.trim();

  return (
    <div className="tile p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="display text-h3 leading-snug text-ink-strong">{role}</p>
          <p className="mt-1 text-body text-ink-muted">
            {company ? company : "Company not detected"}
            {lead.location ? ` · ${lead.location}` : ""}
          </p>
          {lead.source ? (
            <Badge tone="outline" className="mt-2">
              {lead.source}
            </Badge>
          ) : null}
        </div>
        {fit ? <FitScore fit={fit} /> : null}
      </div>

      {fit ? <FitReasons fit={fit} /> : null}

      {/*
        A few lines of what was captured.

        Not decoration: the company and role are guesses made by the parser, and
        this is the only thing on the row that lets someone tell a real listing
        from a cookie banner before spending an analysis on it.
      */}
      <p className="mt-3 line-clamp-2 text-caption leading-relaxed text-ink-subtle">
        {lead.data.text.slice(0, 320)}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        {dismissed ? (
          <form action={restoreLead}>
            <input type="hidden" name="id" value={lead.id} />
            <Button type="submit" size="sm" variant="secondary">
              Move back to inbox
            </Button>
          </form>
        ) : (
          <Button asChild size="sm" className="group">
            <Link href={`/analyze?lead=${encodeURIComponent(lead.id)}`}>
              Analyse
              <ArrowRight className="transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
          </Button>
        )}

        {!dismissed ? (
          <form action={dismissLead}>
            <input type="hidden" name="id" value={lead.id} />
            <Button type="submit" size="sm" variant="ghost">
              Not this one
            </Button>
          </form>
        ) : (
          <form action={removeLead}>
            <input type="hidden" name="id" value={lead.id} />
            <Button type="submit" size="sm" variant="ghost">
              Delete
            </Button>
          </form>
        )}

        <span className="ml-auto text-caption text-ink-subtle">
          {formatDate(lead.capturedAt)}
        </span>

        {lead.url ? (
          <a
            href={lead.url}
            target="_blank"
            rel="noreferrer noopener"
            className="text-caption text-ink-subtle underline-offset-2 hover:text-ink hover:underline"
          >
            Original
          </a>
        ) : null}
      </div>
    </div>
  );
}
