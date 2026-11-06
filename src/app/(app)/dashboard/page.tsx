import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronDown, Compass } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import {
  findAnalysis,
  listAnalyses,
  listApplications,
  listSimulations,
  listUpcomingInterviews,
  recurringGaps,
  searchStats,
} from "@/lib/db/store";
import { NextActionPanel } from "@/components/app/next-action";
import { UpcomingInterviews } from "@/components/app/upcoming-interviews";
import { ProgressBand } from "@/components/app/progress-band";
import { AttentionList } from "@/components/app/attention-list";
import {
  attentionRows,
  improvementSignals,
  trendStatement,
  whereYouAre,
} from "@/lib/progress";
import { dashboardAction } from "@/lib/next-action";
import { buildDiagnostic } from "@/lib/analysis/diagnostic";
import { Button } from "@/components/ui/button";
import { Caveat, EmptyState, PageHeader } from "@/components/ui/primitives";
import { SearchOverview } from "@/components/app/search-overview";
import { Reveal } from "@/components/motion/reveal";
import { AppCard } from "@/components/ui/app-card";
import { Briefcase, ChartNoAxesColumn, LayoutGrid, Sparkles, Target, TrendingUp } from "lucide-react";
import { ScoreRing } from "@/components/ui/score-ring";
import { ReadinessDots } from "@/components/app/readiness";
import { readinessFor } from "@/lib/readiness";
import { triage } from "@/lib/analysis/triage";
import { PLAN_LIMITS } from "@/lib/pricing";
import { STAGE_LABEL, jobHeading } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Attention, type AttentionItem } from "@/components/app/attention";
import { PipelineFunnel } from "@/components/app/pipeline-funnel";
import { ScoreOutcome } from "@/components/app/score-outcome";
import { RecurringGaps } from "@/components/app/recurring-gaps";
import type { Application } from "@/lib/types";

export const metadata: Metadata = { title: "Overview" };

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * Which application needs attention, and why.
 *
 * "Needs attention" is the weakest *live* application that we have actually
 * analysed — closed outcomes are not actionable, and an application without an
 * analysis has no finding to report. The diagnostic is then re-run on the stored
 * analysis so the finding quoted here is the same one the analysis page shows;
 * deriving it a second way is how two screens start disagreeing about the same
 * application.
 *
 * Returns `null` rather than inventing something when there is nothing to say.
 */
async function attentionItem(
  applications: Application[],
  userId: string,
): Promise<AttentionItem | null> {
  const live = applications.filter(
    (a) => a.analysisId && a.stage !== "rejected" && a.stage !== "offer",
  );

  /*
   * Ranked on the analysis, not on the application row.
   *
   * The row's `score` is a denormalised copy, and until schema 9 nothing
   * refreshed it — so ranking by it could pick an application on the strength of
   * a number the analysis no longer agreed with, then render that stale number
   * beside a finding read fresh from the analysis. Two figures for one
   * application, disagreeing, in the same card.
   *
   * Loading every analysis to rank them is the honest way to do it and is a
   * local read; if that ever becomes expensive, the fix is to store the score in
   * one place rather than to rank on a copy.
   */
  const loaded = (
    await Promise.all(
      live.map(async (application) => ({
        application,
        analysis: await findAnalysis(application.analysisId!, userId),
      })),
    )
  )
    .filter((entry) => entry.analysis !== null)
    .sort((a, b) => a.analysis!.score - b.analysis!.score);

  for (const { application, analysis } of loaded) {
    const { headlineRisk } = buildDiagnostic(analysis!);
    if (!headlineRisk) continue;

    return {
      applicationId: application.id,
      analysisId: application.analysisId,
      company: analysis!.job.company,
      role: analysis!.job.title,
      score: analysis!.score,
      // The stored band, not `bandFor(score)` — they agree by construction
      // today, and passing the one the analysis was written with is what keeps
      // them agreeing if the thresholds ever move.
      band: analysis!.band,
      title: headlineRisk.title,
      impact: headlineRisk.impact,
      problem: headlineRisk.problem,
      mayReadAs: headlineRisk.mayReadAs,
      fix: headlineRisk.fix,
      requirement: headlineRisk.requirement,
      current: headlineRisk.current,
      match: headlineRisk.match,
      required: headlineRisk.required,
      evidence: headlineRisk.evidence,
      delta: headlineRisk.delta,
      effortMinutes: headlineRisk.effortMinutes,
    };
  }

  return null;
}

export default async function DashboardPage() {
  const user = await requireUser();
  const [applications, stats, gaps, analyses, interviews, simulations] = await Promise.all([
    listApplications(user.id),
    searchStats(user.id),
    recurringGaps(user.id),
    listAnalyses(user.id),
    listUpcomingInterviews(user.id),
    listSimulations(user.id),
  ]);

  const firstName = user.name.split(/\s+/)[0];
  const attention = await attentionItem(applications, user.id);
  const needsAttention = attentionRows(applications, analyses);

  /*
   * The queue, with its head pulled out — not the same application three times.
   *
   * `attention` is the deepest finding on the weakest live application.
   * `needsAttention` is the ranked list of what needs doing. On almost every
   * real account the first row of the second **is** the first, so the dashboard
   * ran a full finding card headed "The finding costing you most" directly
   * under a ranked list whose top row was the same company, the same role and
   * the same recommendation — and both sat under a next-action panel that had
   * already named it, under a greeting that had named it again.
   *
   * Four statements of one fact before the reader scrolled. They are one
   * section now: the head of the queue, opened, then the rest of the queue.
   */
  const queue = attention
    ? needsAttention.filter((row) => row.applicationId !== attention.applicationId)
    : needsAttention;

  /*
   * One sentence, and it says something no section below it says.
   *
   * It used to read "The weakest of your live applications is Meridian
   * Robotics. One change is worth more than the rest." — which is the exact
   * claim of the section heading, the next-action panel and the finding card
   * beneath it. A page header that pre-announces its own first section is
   * spending the most valuable line on the screen on a duplicate.
   *
   * A count is the one orientation the sections cannot give, because each of
   * them shows only its own part of it.
   */
  const pending = needsAttention.length;
  const contextLine = pending
    ? `${pending === 1 ? "One application needs" : `${pending} applications need`} your attention today.`
    : applications.length
      ? "Nothing needs your attention right now."
      : "Let's see how well you match.";

  /*
   * The numbers that answer "how is it going?" in one glance, computed
   * here from the same lists the sections below use — not a second query.
   */
  const live = applications.filter((a) => a.stage !== "rejected");
  const inConversation = live.filter((a) => ["interview", "assessment", "final", "offer"].includes(a.stage)).length;
  const scored = live.filter((a) => typeof a.score === "number") as (Application & { score: number })[];
  const best = scored.reduce<(Application & { score: number }) | null>((top, a) => (top && top.score >= a.score ? top : a), null);
  const recoverable = analyses.reduce((sum, a) => sum + Math.max(0, triage(a).recoverable), 0);
  const plan = PLAN_LIMITS[user.plan];
  const byId = new Map(analyses.map((a) => [a.id, a]));
  const readiness = (a: Application) => readinessFor(a, a.analysisId ? (byId.get(a.analysisId) ?? null) : null, simulations, plan);
  const action = dashboardAction(user, analyses, applications);

  return (
    <div className="container stagger py-6 sm:py-12 lg:py-16">
      <PageHeader
        eyebrow="Today"
        title={
          <>
            {greeting()}, {firstName}
          </>
        }
        description={contextLine}
      />

      {/*
        The way out for someone who is stuck.

        Shown when the evidence says so rather than always: several things
        sent and nothing at interview stage is exactly the person the one
        job-at-a-time answer cannot help, and exactly the person who will
        not think to go looking for a page called "Where to start".
      */}
      {live.length >= 3 && inConversation === 0 ? (
        <Link
          href="/start"
          className="focus-ring tile mb-5 flex items-center gap-3 px-4 py-3.5 pressable"
        >
          <Compass className="size-4 shrink-0 text-accent" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-body font-semibold text-ink-strong">
              Applied to {live.length} and heard nothing?
            </span>
            <span className="block text-caption text-ink-muted">
              One question, and we will tell you which of the four things it is.
            </span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />
        </Link>
      ) : null}

      {/* An interview on the calendar outranks everything else on this page. */}
      {interviews.length ? (
        <div className="mb-5">
          <UpcomingInterviews events={interviews} applications={applications} />
        </div>
      ) : null}

      {/*
        THE ONE THING. A tinted card with a single sentence and a single
        button. This is the answer to "what should I do now?", and it is the
        only thing on the page allowed a filled button besides the bar.
      */}
      <AppCard tint="lime" icon={Sparkles} title="Your next move">
        {/*
          No tile inside the card.

          A pastel card holding one white box holding one sentence is two
          surfaces, two radii and two paddings spent on a single idea, and
          a page of those reads as boxes inside boxes rather than as
          answers. The tint is already a surface; the sentence can sit on
          it. Tiles stay where they earn their keep — a *set* of
          comparable things, where the box is what makes them countable.
        */}
        <NextActionPanel action={action} eyebrow="" />
      </AppCard>

      {/*
        AT A GLANCE. Four tiles a thumb can read without scrolling: how many
        are live, how many are talking to you, your strongest, and what is
        still on the table. Each one is a number the reader can act on.
      */}
      <div className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Glance label="Live applications" value={String(live.length)} note="still open" href="/applications" />
        <Glance label="At interview" value={String(inConversation)} note={inConversation ? "or further along" : "none yet"} href="/applications?stage=interviewing" />
        <Glance
          label="Strongest"
          value={best ? <ScoreRing score={best.score} size={44} /> : "—"}
          note={best ? best.company : "analyse a job"}
          href={best?.analysisId ? `/analysis/${best.analysisId}` : "/analyze"}
        />
        <Glance label="Points to gain" value={recoverable ? `+${recoverable}` : "0"} note={recoverable ? "by rewriting" : "nothing left to rewrite"} href="/applications" tone={recoverable ? "positive" : undefined} />
      </div>

      {/* The queue: what needs you, ranked, with the head opened. */}
      {attention || queue.length ? (
        <AppCard
          tint="pink"
          icon={LayoutGrid}
          title="What to do first"
          description="The ones where you can still gain the most, or where someone else is now waiting on you."
          note={`${(attention ? 1 : 0) + queue.length} ${(attention ? 1 : 0) + queue.length === 1 ? "application" : "applications"}`}
          className="mt-5"
        >
          <div className="space-y-2">
            {attention ? <Attention item={attention} /> : null}
            {queue.length ? <AttentionList rows={queue} /> : null}
          </div>
        </AppCard>
      ) : null}

      {/*
        YOUR APPLICATIONS — rings and readiness. A ring per row so the eight
        scores are shapes to compare rather than a column to read; four dots
        under each so "what is left to do on this one" needs no click.
      */}
      <AppCard
        icon={Briefcase}
        title="Your applications"
        note={applications.length > 6 ? `${applications.length} tracked` : undefined}
        className="mt-5"
        action={
          applications.length > 6 ? (
            <Button asChild variant="ghost" size="sm">
              <Link href="/applications">
                View all
                <ArrowRight />
              </Link>
            </Button>
          ) : null
        }
      >
        {live.length ? (
          <ul className="grid gap-2">
            {[...live]
              .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
              .slice(0, 6)
              .map((application) => {
                const r = readiness(application);
                return (
                  <li key={application.id} className="min-w-0">
                    <Link
                      href={`/applications/${application.id}`}
                      className="tile focus-ring flex items-center gap-3 px-4 py-3 pressable"
                    >
                      {typeof application.score === "number" ? (
                        <ScoreRing score={application.score} size={44} />
                      ) : (
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-raised text-caption text-ink-subtle">—</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body font-semibold text-ink-strong">{jobHeading(application.company, application.role).title}</span>
                        <span className="block truncate text-caption text-ink-muted">{jobHeading(application.company, application.role).subtitle}</span>
                        <ReadinessDots readiness={r} className="mt-1.5" />
                      </span>
                      <span className="shrink-0 rounded-pill bg-raised px-2.5 py-0.5 text-caption font-medium text-ink">
                        {STAGE_LABEL[application.stage]}
                      </span>
                    </Link>
                  </li>
                );
              })}
          </ul>
        ) : (
          <EmptyState
            title="No applications yet."
            description="Check your first job to see how well you match."
            action={
              <Button asChild>
                <Link href="/analyze">Analyze a job</Link>
              </Button>
            }
          />
        )}
        {live.length ? (
          <Caveat>
            <span className="mt-4 block">
              A score says how well your CV matches that one job. It does not
              predict whether you will be hired.
            </span>
          </Caveat>
        ) : null}
      </AppCard>

      {/* Where you are and what has improved. */}
      <AppCard
        icon={TrendingUp}
        title="Where you are"
        collapsible
        note="Your search so far"
        className="mt-5"
      >
        <ProgressBand
          where={whereYouAre(applications, analyses)}
          trend={trendStatement(stats.trend.map((point) => point.value))}
          improvements={improvementSignals(analyses)}
        />
      </AppCard>

      {/* Gaps that keep coming back — the one thing worth an evening. */}
      {gaps.length ? (
        <AppCard
          tint="peach"
          icon={Target}
          collapsible
          note="Gaps that cost you on more than one job"
          title="What one evening of editing is worth, across everything"
          description="Things that more than one of your jobs asked for, and your CV does not show. Fix one of these and it helps every one of them at once."
          className="mt-5"
        >
          <RecurringGaps gaps={gaps} />
        </AppCard>
      ) : null}

      {/*
        THE ANALYTICS, folded. Charts are for a second visit; on a phone
        they are also the heaviest thing on the page. A native disclosure,
        closed by default, with the section inside it unchanged.
      */}
      {applications.length >= 3 || stats.hasEnoughData ? (
        <details className="group mt-5">
          <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl bg-surface/70 px-5 py-4 ring-1 ring-ink/[0.05] [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block text-body font-semibold text-ink-strong">How your search is going</span>
              <span className="block text-caption text-ink-muted">Strength over time, where applications stop, score against outcome.</span>
            </span>
            <ChevronDown className="size-4 shrink-0 text-ink-subtle transition-transform duration-200 group-open:rotate-180" aria-hidden />
          </summary>
          <AppCard tint="lavender" icon={ChartNoAxesColumn} title="How your search is going" className="mt-2">
            <div className="space-y-4">
              <SearchOverview stats={stats} />
              {applications.length >= 3 ? (
                <div className="grid grid-cols-1 gap-2 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
                  <div className="tile p-6">
                    <h3 className="text-body font-semibold text-ink-strong">Where your applications stop</h3>
                    <p className="mt-1 text-caption leading-relaxed text-ink-muted">Counted cumulatively — an offer also passed through every stage before it.</p>
                    <div className="mt-5">
                      <PipelineFunnel applications={applications} />
                    </div>
                  </div>
                  <div className="tile p-6">
                    <h3 className="text-body font-semibold text-ink-strong">Score against outcome</h3>
                    <p className="mt-1 text-caption leading-relaxed text-ink-muted">Every scored application, plotted against how far it got — how you check whether the score has been worth anything.</p>
                    <div className="mt-5">
                      <ScoreOutcome applications={applications} />
                    </div>
                  </div>
                </div>
              ) : null}
              <div className="tile px-6 py-5">
                <h3 className="text-body font-semibold text-ink-strong">Patterns in your search</h3>
                <div className="mt-4">
                  {stats.hasEnoughData && stats.insights.length ? (
                    <ul className="divide-y divide-line">
                      {stats.insights.map((insight, index) => (
                        <li key={insight}>
                          <Reveal delay={Math.min(index * 0.06, 0.24)} className="max-w-3xl py-4 text-body leading-relaxed text-ink">
                            {insight}
                          </Reveal>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="max-w-2xl py-4 text-body text-ink-muted">
                      Not enough history yet. Patterns need <span className="tabular text-ink">6</span> applications with{" "}
                      <span className="tabular text-ink">4</span> of them scored — you have{" "}
                      <span className="tabular text-ink">{stats.applications}</span> {stats.applications === 1 ? "application" : "applications"},{" "}
                      <span className="tabular text-ink">{stats.scored}</span> scored.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </AppCard>
        </details>
      ) : null}
    </div>
  );
}

/** One at-a-glance tile: a label, a figure, a note, and a place to go. */
function Glance({
  label,
  value,
  note,
  href,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  note: string;
  href: string;
  tone?: "positive";
}) {
  return (
    <Link
      href={href}
      className="panel focus-ring flex min-h-[7rem] flex-col justify-between p-4 pressable"
    >
      <span className="text-caption text-ink-subtle">{label}</span>
      <span className={cn("tabular display mt-2 text-h1 leading-none text-ink-strong", tone === "positive" && "text-positive")}>{value}</span>
      <span className="mt-1.5 truncate text-caption text-ink-muted">{note}</span>
    </Link>
  );
}
