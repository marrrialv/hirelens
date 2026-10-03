import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis } from "@/lib/db/store";

import { NextActionPanel } from "@/components/app/next-action";
import { interviewPrepAction } from "@/lib/next-action";
import { UpgradePanel } from "@/components/app/upgrade-panel";
import { QuestionBrowser } from "@/components/interview/question-browser";
import { PLAN_LIMITS } from "@/lib/pricing";
import { AppCard } from "@/components/ui/app-card";
import { ListChecks, MessageSquareText } from "lucide-react";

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

  const isPro = PLAN_LIMITS[user.plan].simulator;
  const questionCap = PLAN_LIMITS[user.plan].questions;
  const questions =
    questionCap === null
      ? analysis.interview.questions
      : analysis.interview.questions.slice(0, questionCap);

  return (
    <div className="space-y-5">
      <AppCard
        tint="peach"
        icon={MessageSquareText}
        level={1}
        title="Your interview"
        description={`Questions we built from this job, from ${analysis.job.company}, and from your CV. Each one tells you why it is likely to come up, and the best example you already have to answer it.`}
      >
        {/*
          "Start simulator" sat in the heading corner as a bare button, at the same
          weight as a page title, saying nothing about what it costs or produces.
          The recommendation now states both — how many questions, drawn from
          what, roughly how long — and the alternatives sit below it as links.
        */}
        <div className="tile px-5 py-5">
          <NextActionPanel action={interviewPrepAction(analysis, isPro)} eyebrow="" />
        </div>
      </AppCard>

      <AppCard
        icon={ListChecks}
        title="Likely questions"
        note={`${questions.length} for this role`}
      >
        <QuestionBrowser
          questions={questions}
          questionsToAsk={analysis.interview.questionsToAsk}
        />
      </AppCard>

      {!isPro && analysis.interview.questions.length > 5 ? (
        <UpgradePanel
          plan={user.plan}
          needs="plus"
          title={`${analysis.interview.questions.length - (PLAN_LIMITS[user.plan].questions ?? 0)} more questions this job implies`}
          description="Free shows the five most likely. Plus shows every question, the strongest evidence you already have for each, and the follow-up each one usually leads to."
        />
      ) : null}
    </div>
  );
}
