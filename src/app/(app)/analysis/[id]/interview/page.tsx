import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Mic } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis } from "@/lib/db/store";
import { Button } from "@/components/ui/button";
import { Card, SectionHeading } from "@/components/ui/primitives";
import { NextActionPanel } from "@/components/app/next-action";
import { interviewPrepAction } from "@/lib/next-action";
import { QuestionBrowser } from "@/components/interview/question-browser";

export const metadata: Metadata = { title: "Your interview" };

export default async function InterviewPrepPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const analysis = await findAnalysis(id, user.id);
  if (!analysis) notFound();

  const isPro = user.plan === "pro";
  const questions = isPro
    ? analysis.interview.questions
    : analysis.interview.questions.slice(0, 5);

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Your interview"
        description={`Questions derived from this listing, ${analysis.job.company}, and your CV — with the reason each is likely to come up and the strongest thing you have to answer it with.`}
      />

      {/*
        "Start simulator" sat in the heading corner as a bare button, at the same
        weight as a page title, saying nothing about what it costs or produces.
        The recommendation now states both — how many questions, drawn from
        what, roughly how long — and the alternatives sit below it as links.
      */}
      <NextActionPanel
        action={interviewPrepAction(analysis, isPro)}
        eyebrow="What to do now"
      />

      <QuestionBrowser
        questions={questions}
        questionsToAsk={analysis.interview.questionsToAsk}
      />

      {!isPro && analysis.interview.questions.length > 5 ? (
        <Card className="p-6">
          <p className="text-body font-semibold text-ink">
            {analysis.interview.questions.length - 5} more questions on Pro
          </p>
          <p className="mt-1.5 max-w-2xl text-body leading-relaxed text-ink-muted">
            The free plan shows the five most relevant. Pro adds the rest, your
            strongest evidence for each, likely follow-ups, and the interview
            simulator.
          </p>
          <Button asChild variant="secondary" size="sm" className="mt-4">
            <Link href="/settings#plan">Activate Pro</Link>
          </Button>
        </Card>
      ) : null}
    </div>
  );
}
