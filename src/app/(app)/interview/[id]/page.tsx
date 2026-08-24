import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis } from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { InterviewSimulator } from "@/components/interview/simulator";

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
    <div className="container max-w-5xl py-12 sm:py-16">
      <Link
        href={`/analysis/${analysis.id}/interview`}
        className="focus-ring mb-6 inline-flex items-center gap-1.5 rounded text-body text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" />
        Interview prep
      </Link>

      {user.plan !== "pro" ? (
        <Card className="p-6">
          <p className="display text-h3 text-ink-strong">
            The interview simulator is a Pro feature
          </p>
          <p className="mt-1.5 max-w-lg text-body leading-relaxed text-ink-muted">
            Practise against the questions this specific role is likely to ask,
            with scored feedback on depth, specificity, structure, impact and
            communication.
          </p>
          <Button asChild className="mt-5">
            <Link href="/settings#plan">Activate Pro</Link>
          </Button>
        </Card>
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
