import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import {
  findAnalysis,
  listAnalyses,
  listApplications,
  recurringGaps,
  searchStats,
} from "@/lib/db/store";
import { NextActionPanel } from "@/components/app/next-action";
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
import {
  Card,
  Caveat,
  EmptyState,
  PageHeader,
  SectionHeading,
} from "@/components/ui/primitives";
import { SearchOverview } from "@/components/app/search-overview";
import { Reveal } from "@/components/motion/reveal";
import { ApplicationsList } from "@/components/app/applications-list";
import { Attention, type AttentionItem } from "@/components/app/attention";
import { PipelineFunnel } from "@/components/app/pipeline-funnel";
import { ScoreOutcome } from "@/components/app/score-outcome";
import { RecurringGaps } from "@/components/app/recurring-gaps";
import { hasNamedCompany, type Application } from "@/lib/types";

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
  const [applications, stats, gaps, analyses] = await Promise.all([
    listApplications(user.id),
    searchStats(user.id),
    recurringGaps(user.id),
    listAnalyses(user.id),
  ]);

  const firstName = user.name.split(/\s+/)[0];
  const attention = await attentionItem(applications, user.id);
  const needsAttention = attentionRows(applications, analyses);

  /*
   * One sentence, and it says the most useful true thing available.
   *
   * It used to count applications with a `nextAction` string — a number the user
   * cannot act on and did not ask for. The order below is the order of urgency:
   * a real finding beats a stage update, which beats a bare count.
   */
  const contextLine = attention
    ? `The weakest of your live applications is ${
        // Never the sentinel. "The weakest of your live applications is Unknown
        // company" reads as a bug in a sentence that is supposed to orient the
        // reader; the role identifies it perfectly well when the listing named
        // no employer.
        hasNamedCompany(attention.company) ? attention.company : attention.role
      }. One change is worth more than the rest.`
    : applications.length
      ? "Nothing is flagged on your live applications right now."
      : "Let's find out where you stand.";

  return (
    <div className="container py-12 sm:py-16">
      <PageHeader
        title={
          <>
            {greeting()}, {firstName}
          </>
        }
        description={contextLine}
        action={
          <Button asChild>
            <Link href="/analyze">
              <Plus />
              Analyze a job
            </Link>
          </Button>
        }
      />

      {/*
        The state of the search, up top and answering a direction.

        This was four bare figures with a hairline between them: honest, and
        answering none of the questions someone opens a dashboard holding. The
        trend is the same average drawn over the sequence it came from, which is
        the difference between a number and a bearing.
      */}
      {/*
        The recommendation, before the numbers.

        The dashboard opened with four figures and a "Analyze a job" button in
        the corner — the same button on every visit, regardless of whether the
        user had an unfinished application worth thirty points. A dashboard
        should answer "what should I do now?" before it answers "how am I
        doing?", because the second question is only interesting if the first
        one has an answer.
      */}
      <section className="mt-8">
        <NextActionPanel action={dashboardAction(user, analyses, applications)} />
      </section>

      {/*
        Where you are and what has improved — not four numerals.

        SearchOverview put Applications / Interviews / Offers / Avg. strength in
        a band at the top. None of the four changes what the reader does next,
        and the average was taken across listings that were never the same
        question. The counts survive inside a sentence that says what they mean
        together; the trend survives with its caveat attached.
      */}
      <section className="mt-10">
        <ProgressBand
          where={whereYouAre(applications, analyses)}
          trend={trendStatement(stats.trend.map((point) => point.value))}
          improvements={improvementSignals(analyses)}
        />
      </section>

      {/*
        THE PRIMARY BLOCK.

        Everything above is orientation; this is the dashboard's actual job. It
        gets the most space, the only accent-coloured call to action above the
        fold, and the only surface on the page that lifts on hover — so the
        hierarchy is carried by weight rather than by all six sections shouting
        at the same volume, which is what they used to do.
      */}
      {/*
        Three, ranked, each with its own action — then the single deepest
        finding underneath.

        This was one card. One application is too few to plan an evening
        around, and the six below it were in creation order, which is the one
        ordering guaranteed to carry no information about urgency.
      */}
      {needsAttention.length ? (
        <section className="mt-16">
          <SectionHeading
            title="What needs you today"
            description="Ranked by what is actually at stake — points still recoverable, or a stage with someone else's deadline on it."
          />
          <div className="mt-6">
            <AttentionList rows={needsAttention} />
          </div>
        </section>
      ) : null}

      {attention ? (
        <section className="mt-16">
          <SectionHeading
            title="The finding costing you most"
            description="Quoted from the listing and your CV."
          />
          <div className="mt-6">
            <Attention item={attention} />
          </div>
        </section>
      ) : null}

      {/*
        Promoted out of the analytics block at the bottom of the page.

        "Gaps that keep coming back" answers "what should I work on today?" —
        the one item on this page whose payoff is not confined to a single
        application — and it was sitting below two charts under a heading that
        began "How your search is going". Ranked by leverage, it belongs above
        the list of individual applications, not beneath the reporting.
      */}
      {gaps.length ? (
        <section className="mt-16">
          <SectionHeading
            title="Worth an evening, across every application"
            description="Requirements more than one of your target roles asked for and your CV did not evidence. Closing one of these pays on all of them at once."
          />
          <div className="mt-6">
            <Card className="p-6">
              <RecurringGaps gaps={gaps} />
            </Card>
          </div>
        </section>
      ) : null}

      <section className="mt-16">
        <SectionHeading
          title="Your applications"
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
        />
        <div className="mt-6">
          {applications.length ? (
            <ApplicationsList applications={applications.slice(0, 6)} />
          ) : (
            <EmptyState
              title="No applications yet."
              description="Analyze your first job to see where you stand."
              action={
                <Button asChild>
                  <Link href="/analyze">Analyze a job</Link>
                </Button>
              }
            />
          )}
        </div>
        {applications.length ? (
          <Caveat>
            <span className="mt-4 block">
              Scores describe how competitive an application is against that
              specific listing. They are not predictions of a hiring decision.
            </span>
          </Caveat>
        ) : null}
      </section>

      {/*
        THE ANALYTICS, DEMOTED AND GROUPED.

        Pipeline, score validity, recurring gaps and patterns were four separate
        top-level sections, each with its own `h2` and the same 64px above it as
        every other section — so a chart about conversion rates arrived with the
        same authority as the one thing the user needed to do today.
        They are one section now, under one heading, with `h3` subheadings
        inside. Same information, correctly ranked.
      */}
      {applications.length >= 3 || gaps.length || stats.hasEnoughData ? (
        <section className="mt-24">
          <SectionHeading
            title="How your search is going"
            description="Measured across your own applications, and shown only once there is enough history for it to mean anything."
          />

          <div className="mt-8 space-y-12">
            {/*
              The counts and the trend line, kept — moved rather than deleted.

              They were the top of the page, which gave four status figures the
              authority of the first thing read. As reporting they are fine, and
              a chart of application strength over time genuinely belongs in a
              section headed "how your search is going". What it does not belong
              at is the top, above the one thing the reader has to do today.
            */}
            <SearchOverview stats={stats} />

            {applications.length >= 3 ? (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
                <Card className="p-6">
                  <h3 className="text-body font-semibold text-ink-strong">
                    Where your applications stop
                  </h3>
                  <p className="mt-1 text-caption leading-relaxed text-ink-muted">
                    Counted cumulatively — an offer also passed through every
                    stage before it.
                  </p>
                  <div className="mt-5">
                    <PipelineFunnel applications={applications} />
                  </div>
                </Card>
                <Card className="p-6">
                  <h3 className="text-body font-semibold text-ink-strong">
                    Score against outcome
                  </h3>
                  <p className="mt-1 text-caption leading-relaxed text-ink-muted">
                    Every scored application, plotted against how far it got —
                    how you check whether the score has been worth anything.
                  </p>
                  <div className="mt-5">
                    <ScoreOutcome applications={applications} />
                  </div>
                </Card>
              </div>
            ) : null}

            <div>
              <h3 className="text-body font-semibold text-ink-strong">
                Patterns in your search
              </h3>
              {/*
                A lightbulb icon beside a generated sentence in a rounded card is
                the single most recognisable "AI insights" cliché. These are
                measured statements about the user's own history — they read as
                findings when they are set as findings, not decorated as tips.
              */}
              <div className="mt-4">
                {stats.hasEnoughData && stats.insights.length ? (
                  <ul className="divide-y divide-line">
                    {stats.insights.map((insight, index) => (
                      <li key={insight}>
                        <Reveal
                          delay={Math.min(index * 0.06, 0.24)}
                          className="max-w-3xl py-4 text-body leading-relaxed text-ink"
                        >
                          {insight}
                        </Reveal>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="max-w-2xl py-4 text-body text-ink-muted">
                    {/*
                      The real threshold, and where the reader actually stands
                      against it. This used to name one number and count a
                      different one — "six scored applications. You have 3",
                      where the 3 was every application, scored or not, and the
                      gate is in fact two separate counts.
                    */}
                    Not enough history yet. Patterns need{" "}
                    <span className="tabular text-ink">6</span> applications with{" "}
                    <span className="tabular text-ink">4</span> of them scored — you
                    have <span className="tabular text-ink">{stats.applications}</span>{" "}
                    {stats.applications === 1 ? "application" : "applications"},{" "}
                    <span className="tabular text-ink">{stats.scored}</span> scored.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
