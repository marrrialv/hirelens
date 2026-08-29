import type { Metadata } from "next";
import { NextActionPanel } from "@/components/app/next-action";
import { applicationAction } from "@/lib/next-action";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, FileText, Mic, Target } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis, findApplication } from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { Badge, Card, SectionHeading } from "@/components/ui/primitives";
import { ApplicationControls } from "@/components/app/application-controls";
import { STAGE_LABEL } from "@/lib/types";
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
    title: application ? `${application.company} · ${application.role}` : "Application",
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

  const analysis = application.analysisId
    ? await findAnalysis(application.analysisId, user.id)
    : null;

  return (
    <div className="container max-w-5xl py-12 sm:py-16">
      <Link
        href="/applications"
        className="focus-ring mb-6 inline-flex items-center gap-1.5 rounded text-body text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" />
        All applications
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="display text-h1 text-ink-strong">
            {application.company}
          </h1>
          <p className="mt-1 text-lead text-ink-muted">{application.role}</p>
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

        <div className="flex items-center gap-3">
          {application.score !== null ? (
            <div className="text-right">
              <p className="eyebrow">Score</p>
              <p className="tabular display text-h1 text-ink-strong">
                {application.score}
              </p>
            </div>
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
      <div className="mt-8">
        <NextActionPanel action={applicationAction(application, analysis ?? null)} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:items-start">
        <div className="space-y-6">
          <ApplicationControls
            application={application}
            updateAction={updateApplicationAction}
            deleteAction={deleteApplicationAction}
          />

          {analysis ? (
            <section>
              <SectionHeading
                title="What this application is built on"
                description="Everything from the analysis stays attached, so picking this up in three weeks costs you nothing."
              />
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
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
                      : "Derived from the listing"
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
            </section>
          ) : (
            <Card className="p-6">
              <p className="text-body font-semibold text-ink">
                No analysis attached
              </p>
              <p className="mt-1.5 max-w-2xl text-body leading-relaxed text-ink-muted">
                This application was tracked without a full analysis. Analyse the
                listing to get a score, the gaps, and interview preparation.
              </p>
              <Button asChild size="sm" variant="secondary" className="mt-4">
                <Link href="/analyze">Analyze this job</Link>
              </Button>
            </Card>
          )}
        </div>

        <Card>
          <div className="px-5 pb-1 pt-5">
            <p className="text-body font-semibold text-ink-strong">Timeline</p>
          </div>
          <ol className="px-5 pb-5 pt-3">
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
        </Card>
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
      <Card className="panel-interactive h-full p-4">
        <div className="text-ink-muted transition-transform duration-200 group-hover:-translate-y-0.5">
          {icon}
        </div>
        <p className="mt-2 text-body font-semibold text-ink">{title}</p>
        <p className="mt-0.5 text-caption text-ink-muted">{detail}</p>
      </Card>
    </Link>
  );
}
