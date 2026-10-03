import type { Metadata } from "next";
import { NextActionPanel } from "@/components/app/next-action";
import { applicationAction } from "@/lib/next-action";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, FileText, History, ListChecks, Mic, SlidersHorizontal, Sparkles, Target } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis, findApplication, listSimulations } from "@/lib/db/store";
import { readinessFor } from "@/lib/readiness";
import { ReadinessList } from "@/components/app/readiness";
import { ScoreRing } from "@/components/ui/score-ring";
import { PLAN_LIMITS } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { AppCard } from "@/components/ui/app-card";
import { ApplicationControls } from "@/components/app/application-controls";
import { STAGE_LABEL, jobHeading } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { updateApplicationAction, deleteApplicationAction } from "../actions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const user = await requireUser();
  const application = await findApplication(id, user.id);
  return {
    title: application ? (jobHeading(application.company, application.role).named ? `${application.company} · ${application.role}` : application.role) : "Application",
  };
}

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const application = await findApplication(id, user.id);
  if (!application) notFound();

  const [analysis, simulations] = await Promise.all([
    application.analysisId ? findAnalysis(application.analysisId, user.id) : Promise.resolve(null),
    listSimulations(user.id),
  ]);
  const readiness = readinessFor(application, analysis ?? null, simulations, PLAN_LIMITS[user.plan]);
  const heading = jobHeading(application.company, application.role);

  return (
    <div className="container max-w-5xl py-6 sm:py-12 lg:py-16">
      <Link
        href="/applications"
        className="focus-ring mb-4 inline-flex items-center gap-1.5 rounded text-body text-ink-muted transition-colors hover:text-ink sm:mb-6"
      >
        <ArrowLeft className="size-3.5" />
        All applications
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="display-lg text-balance text-[2.125rem] leading-[1.1] tracking-[-0.022em] text-ink-strong sm:text-section">
            {heading.title}
          </h1>
          <p className={heading.named ? "mt-1 text-lead text-ink-muted" : "mt-1 text-body text-ink-subtle"}>{heading.subtitle}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-body text-ink-subtle">
            {application.location ? <span>{application.location}</span> : null}
            {application.appliedAt ? (
              <span>Applied {formatDate(application.appliedAt)}</span>
            ) : null}
            {application.sourceUrl ? (
              <a
                href={application.sourceUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="focus-ring inline-flex items-center gap-1 rounded text-accent underline-offset-4 hover:underline"
              >
                Original listing
                <ExternalLink className="size-3" />
              </a>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          {application.score !== null ? (
            <ScoreRing score={application.score} size={56} stroke={5} label="Match score" />
          ) : null}
          <Badge tone="neutral">{STAGE_LABEL[application.stage]}</Badge>
        </div>
      </div>

      {/*
        What this application needs, by where it has got to.

        The page opened straight into stage controls — bookkeeping — with eight
        links and buttons of roughly equal weight below it and no view on which
        of them mattered. A saved application and one at final stage need
        completely different things, and the page knew the stage all along.
      */}
      <AppCard tint="lime" icon={Sparkles} title="What to do now" className="mt-6 sm:mt-8">
        <div className="tile px-4 py-4 sm:px-5 sm:py-5">
          <NextActionPanel action={applicationAction(application, analysis ?? null)} eyebrow="" />
        </div>
      </AppCard>

      {/*
        The four steps between "saved a listing" and "walked into the room
        ready". Each row is a link to the step; a locked one names its plan.
        This is the thread the product was missing — see lib/readiness.ts.
      */}
      <AppCard
        icon={ListChecks}
        title="Ready to apply?"
        note={`${readiness.done} of ${readiness.total}`}
        className="mt-4 sm:mt-5"
        description={
          readiness.next
            ? `${readiness.total - readiness.done} ${readiness.total - readiness.done === 1 ? "step" : "steps"} left before this one is as strong as it can be.`
            : "Every step is done. Nothing here is left to chance."
        }
      >
        <ReadinessList readiness={readiness} />
      </AppCard>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-5 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:items-start">
        <div className="space-y-4 sm:space-y-5">
          <AppCard icon={SlidersHorizontal} title="Stage and notes">
            <ApplicationControls
              application={application}
              updateAction={updateApplicationAction}
              deleteAction={deleteApplicationAction}
            />
          </AppCard>

          {analysis ? (
            <AppCard
              tint="sky"
              icon={Target}
              title="What this application is built on"
              description="Everything from the analysis stays attached, so picking this up in three weeks costs you nothing."
            >
              <div className="grid gap-2 sm:grid-cols-2">
                <LinkCard
                  href={`/analysis/${analysis.id}`}
                  icon={<Target className="size-4" />}
                  title="The analysis"
                  detail={`Scored ${analysis.score}/100 · ${analysis.skillRows.length} requirements checked`}
                />
                <LinkCard
                  href={`/analysis/${analysis.id}/company`}
                  icon={<FileText className="size-4" />}
                  title="Company research"
                  detail={
                    analysis.company.hasDeepResearch
                      ? `${analysis.company.sources.length} sources`
                      : "Taken from the job ad"
                  }
                />
                <LinkCard
                  href={`/analysis/${analysis.id}/interview`}
                  icon={<FileText className="size-4" />}
                  title="Interview prep"
                  detail={`${analysis.interview.questions.length} likely questions`}
                />
                <LinkCard
                  href={`/interview/${analysis.id}`}
                  icon={<Mic className="size-4" />}
                  title="Interview simulator"
                  detail="Practise with scored feedback"
                />
              </div>
            </AppCard>
          ) : (
            <AppCard tint="sky" icon={Target} title="No analysis attached">
              <div className="tile p-4 sm:p-6">
              <p className="text-body font-semibold text-ink">
                Nothing to build on yet
              </p>
              <p className="mt-1.5 max-w-2xl text-body leading-relaxed text-ink-muted">
                This application was tracked without a full analysis. Analyse the
                listing to get a score, the gaps, and interview preparation.
              </p>
              <Button asChild size="sm" variant="secondary" className="mt-4">
                <Link href="/analyze">Analyze this job</Link>
              </Button>
              </div>
            </AppCard>
          )}
        </div>

        <AppCard icon={History} title="Timeline" note={`${application.timeline.length}`}>
          <ol className="tile px-4 py-4 sm:px-5">
            {[...application.timeline]
              .sort((a, b) => b.at.localeCompare(a.at))
              .map((entry, index, all) => (
                <li key={`${entry.at}-${entry.label}`} className="relative flex gap-3 pb-4 last:pb-0">
                  {index < all.length - 1 ? (
                    <span className="absolute left-[5px] top-4 h-full w-px bg-line" />
                  ) : null}
                  <span className="relative mt-1 size-2.5 shrink-0 rounded-full border-2 border-surface bg-line-strong" />
                  <div className="min-w-0">
                    <p className="text-body text-ink">{entry.label}</p>
                    {entry.detail ? (
                      <p className="text-caption text-ink-muted">{entry.detail}</p>
                    ) : null}
                    <p className="text-caption text-ink-subtle">
                      {formatDate(entry.at)}
                    </p>
                  </div>
                </li>
              ))}
          </ol>
        </AppCard>
      </div>
    </div>
  );
}

function LinkCard({
  href,
  icon,
  title,
  detail,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  detail: string;
}) {
  return (
    // `panel-interactive` rather than a one-off `hover:bg-raised` — this is the
    // same object as the analysis page's "what to do next" cards and should lift
    // the same way. The icon leans toward the destination on hover.
    <Link href={href} className="focus-ring group rounded-xl">
      <div className="tile panel-interactive h-full p-4">
        <div className="text-ink-muted transition-transform duration-200 group-hover:-translate-y-0.5">
          {icon}
        </div>
        <p className="mt-2 text-body font-semibold text-ink">{title}</p>
        <p className="mt-0.5 text-caption text-ink-muted">{detail}</p>
      </div>
    </Link>
  );
}
