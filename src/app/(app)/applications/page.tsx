import type { Metadata } from "next";
import Link from "next/link";
import { LayoutGrid, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses, listApplications, listSimulations } from "@/lib/db/store";
import { readinessFor } from "@/lib/readiness";
import { PLAN_LIMITS } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { Caveat, EmptyState, FilterPill, PageHeader } from "@/components/ui/primitives";
import { AppCard } from "@/components/ui/app-card";
import { Briefcase, ChartNoAxesColumn } from "lucide-react";
import { ApplicationsList } from "@/components/app/applications-list";
import { PortfolioOverview } from "@/components/app/portfolio-overview";
import { type Stage } from "@/lib/types";

export const metadata: Metadata = { title: "Applications" };

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string }>;
}) {
  const user = await requireUser();
  const { stage } = await searchParams;
  const [applications, analyses, simulations] = await Promise.all([
    listApplications(user.id),
    listAnalyses(user.id),
    listSimulations(user.id),
  ]);
  const byId = new Map(analyses.map((a) => [a.id, a]));
  const plan = PLAN_LIMITS[user.plan];
  const readiness = new Map(
    applications.map((a) => [a.id, readinessFor(a, a.analysisId ? (byId.get(a.analysisId) ?? null) : null, simulations, plan)]),
  );

  /*
   * Filters are groups, not raw stages.
   *
   * There are eight stages, so the filter row was nine chips — one per stage
   * plus All — and most carried a count of zero or one. That is a state machine
   * rendered as navigation. Nobody thinks "show me my assessments"; they think
   * "what am I waiting on" and "what is live".
   *
   * The groups below are the four questions someone actually asks of their own
   * pipeline, and every stage belongs to exactly one of them.
   */
  const GROUPS = [
    { key: "preparing", label: "Not sent", stages: ["saved", "preparing"] },
    { key: "waiting", label: "Waiting", stages: ["applied"] },
    { key: "interviewing", label: "Interviewing", stages: ["assessment", "interview", "final"] },
    { key: "offers", label: "Offers", stages: ["offer"] },
    { key: "rejected", label: "Rejected", stages: ["rejected"] },
  ] as const satisfies ReadonlyArray<{
    key: string;
    label: string;
    stages: ReadonlyArray<Stage>;
  }>;

  const activeGroup = GROUPS.find((group) => group.key === stage) ?? null;
  const visible = activeGroup
    ? applications.filter((application) =>
        (activeGroup.stages as ReadonlyArray<Stage>).includes(application.stage),
      )
    : applications;

  const countFor = (stages: ReadonlyArray<Stage>) =>
    applications.filter((application) => stages.includes(application.stage)).length;

  // "Active" is everything still in play. A rejection is closed; an offer is
  // very much still a live decision.
  const activeCount = applications.filter((a) => a.stage !== "rejected").length;

  return (
    <div className="container stagger py-6 sm:py-12 lg:py-16">
      <PageHeader
        eyebrow="Your search"
        title={<>Applications</>}
        description={
          <>
            {applications.length
              ? `${activeCount} active ${activeCount === 1 ? "application" : "applications"}${
                  applications.length > activeCount
                    ? `, ${applications.length - activeCount} closed`
                    : ""
                }.`
              : "Everything you analyse is tracked here."}
          </>
        }
        action={
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link href="/applications/board">
                <LayoutGrid />
                Board view
              </Link>
            </Button>
            <Button asChild>
              <Link href="/analyze">
                <Plus />
                Analyze a job
              </Link>
            </Button>
          </div>
        }
      />

      {applications.length === 0 ? (
        <EmptyState
          title="No applications yet."
          description="Check your first job to see how well you match."
          action={
            <Button asChild>
              <Link href="/analyze">Analyze a job</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {/*
            The shape of the search, above the list of it.

            A filter row and eleven rows answer "what is in here". Neither
            answers "where is it stuck" or "was any of it strong" — and the
            second question is the one that changes what someone does next,
            because an individual analysis only ever sees itself.
          */}
          <AppCard
            icon={ChartNoAxesColumn}
            title="The shape of your search"
            collapsible
            note="Where everything is, and how it scored"
          >
            <PortfolioOverview applications={applications} />
          </AppCard>

          <AppCard
            icon={Briefcase}
            title="Every application"
            note={`${visible.length} of ${applications.length}`}
          >
          {/* The tabs sit on a rule, and the rule is what the active tab
              marks. Without it the strip is six chips; with it, one
              object with a position. */}
          <nav className="flex flex-wrap gap-0.5 border-b border-line-strong">
            <FilterPill href="/applications" active={!activeGroup} count={applications.length}>
              All
            </FilterPill>
            {GROUPS.filter((group) => countFor(group.stages)).map((group) => (
              <FilterPill
                key={group.key}
                href={`/applications?stage=${group.key}`}
                active={activeGroup?.key === group.key}
                count={countFor(group.stages)}
              >
                {group.label}
              </FilterPill>
            ))}
          </nav>

          <div className="mt-4">
          {visible.length ? (
            <ApplicationsList applications={visible} readiness={readiness} />
          ) : (
            <EmptyState
              title="Nothing at this stage."
              description="Move an application here as it progresses, or clear the filter to see everything."
              action={
                <Button asChild variant="secondary">
                  <Link href="/applications">Show all</Link>
                </Button>
              }
            />
          )}
          </div>
          </AppCard>

          <Caveat>
            Scores describe how competitive an application is against that
            specific listing. They are not predictions of a hiring decision.
          </Caveat>
        </div>
      )}
    </div>
  );
}

