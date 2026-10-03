import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis } from "@/lib/db/store";

import { UpgradePanel } from "@/components/app/upgrade-panel";
import { InterviewSimulator } from "@/components/interview/simulator";
import { PLAN_LIMITS } from "@/lib/pricing";

export const metadata: Metadata = { title: "Interview simulator" };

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

  return (
    <div className="container max-w-5xl py-6 sm:py-12 lg:py-16">
      <Link
        href={`/analysis/${analysis.id}/interview`}
        className="focus-ring mb-6 inline-flex items-center gap-1.5 rounded text-body text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" />
        Interview prep
      </Link>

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
    </div>
  );
}
