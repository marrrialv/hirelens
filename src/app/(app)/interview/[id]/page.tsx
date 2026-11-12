import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Square } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis } from "@/lib/db/store";
import { UpgradePanel } from "@/components/app/upgrade-panel";
import { InterviewSimulator } from "@/components/interview/simulator";
import { PageHeader } from "@/components/shell/page-header";
import { ContextCard, TipsCard } from "@/components/coach/coach";
import { PLAN_LIMITS } from "@/lib/pricing";
import { jobHeading } from "@/lib/types";

export const metadata: Metadata = { title: "Interview Coach" };

/** A practice session: the questions in the middle, the job and the tips beside them. */
export default async function SimulatorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const analysis = await findAnalysis(id, user.id);
  if (!analysis) notFound();

  // Eight questions is roughly a real loop's worth without becoming a slog.
  const questions = analysis.interview.questions.slice(0, 8);
  const heading = jobHeading(analysis.job.company, analysis.job.title);
  const job = {
    id: analysis.id,
    company: heading.title,
    role: heading.subtitle,
    skills: [...analysis.skillRows]
      .sort((x, y) => (x.importance === y.importance ? 0 : x.importance === "required" ? -1 : 1))
      .slice(0, 3)
      .map((row) => row.skill),
    questions: analysis.interview.questions.length,
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
      <PageHeader
        title="Interview Coach"
        line="Practise real interview questions out loud, with feedback on every answer."
        actions={
          <Link
            href="/interview"
            className="focus-ring pressable inline-flex h-11 items-center gap-2 rounded-xl border border-[hsl(0_80%_60%/0.45)] bg-surface px-4 text-body font-semibold text-[hsl(0_70%_45%)] shadow-card"
          >
            <Square className="size-3.5 fill-current" aria-hidden />
            End session
          </Link>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="app-card min-w-0 p-4 sm:p-6">
          {!PLAN_LIMITS[user.plan].simulator ? (
            <UpgradePanel
              plan={user.plan}
              needs="pro"
              title="Rehearse this interview out loud"
              description="Answer the questions this job is likely to ask. Speak them or type them. We score each answer on five things, and quote back the sentence that let you down."
            />
          ) : (
            <InterviewSimulator
              analysisId={analysis.id}
              company={analysis.job.company}
              role={analysis.job.title}
              questions={questions}
            />
          )}
        </section>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <ContextCard job={job} />
          <TipsCard />
        </div>
      </div>
    </div>
  );
}
