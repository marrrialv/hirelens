import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Mic } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses, listSimulations } from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, SectionHeading } from "@/components/ui/primitives";
import { formatDate, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Interview prep" };

export default async function InterviewIndexPage() {
  const user = await requireUser();
  const [analyses, simulations] = await Promise.all([
    listAnalyses(user.id),
    listSimulations(user.id),
  ]);

  return (
    <div className="container py-12 sm:py-16">
      <PageHeader
        title={<>Interview prep</>}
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
          <section>
            <SectionHeading title="Roles you've analysed" />
            <ul className="mt-5 divide-y divide-line">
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
                    className="group flex flex-wrap items-center gap-x-6 gap-y-3 py-5 transition-colors"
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
                          {analysis.job.company}
                        </span>
                        <span className="truncate text-body text-ink-muted">
                          {analysis.job.title}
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

                    <div className="flex shrink-0 gap-2">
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
          </section>
        </div>
      )}
    </div>
  );
}
