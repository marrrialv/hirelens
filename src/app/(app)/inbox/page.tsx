import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Inbox as InboxIcon, Puzzle } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listLeads, listSearches } from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { AppCard } from "@/components/ui/app-card";
import { Reveal } from "@/components/motion/reveal";
import { formatDate } from "@/lib/utils";
import type { JobLead } from "@/lib/types";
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
 */
export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await requireUser();
  const { view } = await searchParams;
  const dismissed = view === "dismissed";

  const [leads, searches] = await Promise.all([
    listLeads(user.id, dismissed ? ["dismissed"] : ["new"]),
    listSearches(user.id),
  ]);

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
          description="New roles on their boards land in your inbox with a first score."
          className="mb-5"
        >
          <WatchedCompanies searches={searches} suggestions={suggestions} />
        </AppCard>
      ) : null}

      <AppCard
        icon={InboxIcon}
        title={dismissed ? "Dismissed" : "Waiting for you"}
        note={leads.length ? `${leads.length}` : undefined}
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
        <ul className="grid gap-2">
          {leads.map((lead, index) => (
            <li key={lead.id}>
              <Reveal delay={Math.min(index * 0.04, 0.24)}>
                <LeadRow lead={lead} dismissed={dismissed} />
              </Reveal>
            </li>
          ))}
        </ul>
      )}
      </AppCard>
    </div>
  );
}

function LeadRow({ lead, dismissed }: { lead: JobLead; dismissed: boolean }) {
  const role = lead.role?.trim() || lead.data.title?.trim() || "Untitled role";
  const company = lead.company?.trim();

  return (
    <div className="tile p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="display text-h3 leading-snug text-ink-strong">{role}</p>
          <p className="mt-1 text-body text-ink-muted">
            {company ? company : "Company not detected"}
            {lead.location ? ` · ${lead.location}` : ""}
          </p>
        </div>
        {lead.source ? (
          <Badge tone="outline" className="shrink-0">
            {lead.source}
          </Badge>
        ) : null}
      </div>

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
