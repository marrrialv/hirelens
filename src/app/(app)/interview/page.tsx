import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MessageSquareText, Mic } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses, listSimulations } from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/primitives";
import { AppCard } from "@/components/ui/app-card";
import { jobHeading } from "@/lib/types";
import { formatDate, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Interview prep" };

export default async function InterviewIndexPage() {
  const user = await requireUser();
  const [analyses, simulations] = await Promise.all([
    listAnalyses(user.id),
    listSimulations(user.id),
  ]);

  return (
    <div className="container stagger py-6 sm:py-12 lg:py-16">
      <PageHeader
        eyebrow="Coach"
        title={<>Rehearse before it counts.</>}
        description={<>Preparation is per-role. Pick the job you&rsquo;re interviewing for.</>}
      />

      {analyses.length === 0 ? (
        <EmptyState
          title="Nothing to prepare for yet."
          description="Analyze a job first — the questions are generated from that specific listing and your CV, not from a generic bank."
          action={
            <Button asChild>
              <Link href="/analyze">Analyze a job</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          <AppCard icon={MessageSquareText} title="Roles you've analysed" note={`${analyses.length}`}>
            <ul className="grid gap-2">
              {analyses.map((analysis) => {
                const sessions = simulations.filter(
                  (session) => session.analysisId === analysis.id,
                );
                const best = sessions
                  .flatMap((session) => session.turns)
                  .reduce(
                    (max, turn) => Math.max(max, turn.evaluation.overall),
                    0,
                  );

                return (
                  <li
                    key={analysis.id}
                    /*
                      `min-w-0`: a wrapping flex row inside a grid cell is
                      sized by Chrome at its unwrapped width, and the row
                      ran 110px past the card on a phone. Below 640 the
                      actions drop to their own line and fill it.
                    */
                    className="tile group flex min-w-0 flex-col gap-3 px-4 py-4 transition-colors sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:px-5"
                  >
                    {/*
                      The company leads, the role follows it on the same line,
                      and everything else recedes. Sixteen of these used to be
                      sixteen bordered cards each restating the same shape; a
                      rule between rows groups them just as well and lets the
                      eye run down the column of company names.
                    */}
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-baseline gap-x-2.5">
                        <span className="text-h3 font-semibold text-ink-strong">
                          {jobHeading(analysis.job.company, analysis.job.title).title}
                        </span>
                        <span className="truncate text-body text-ink-muted">
                          {jobHeading(analysis.job.company, analysis.job.title).subtitle}
                        </span>
                      </p>
                      <p className="mt-1.5 text-caption text-ink-subtle">
                        {analysis.interview.questions.length} questions · analysed{" "}
                        {formatDate(analysis.createdAt)}
                        {sessions.length
                          ? ` · last practised ${relativeTime(sessions[0].startedAt)}`
                          : ""}
                      </p>
                    </div>

                    {/* The only number here, so it carries weight rather than a badge. */}
                    {best > 0 ? (
                      <div className="text-right">
                        <p className="tabular text-h3 font-semibold text-ink-strong">
                          {best}
                          <span className="text-caption text-ink-subtle">/100</span>
                        </p>
                        <p className="text-meta text-ink-subtle">best answer</p>
                      </div>
                    ) : null}

                    <div className="flex shrink-0 gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
                        <Button asChild size="sm" variant="ghost">
                          <Link href={`/analysis/${analysis.id}/interview`}>
                            Questions
                            <ArrowRight />
                          </Link>
                        </Button>
                        <Button asChild size="sm">
                          <Link href={`/interview/${analysis.id}`}>
                            <Mic />
                            Simulate
                          </Link>
                        </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </AppCard>
        </div>
      )}
    </div>
  );
}
