import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses } from "@/lib/db/store";
import { PageHeader } from "@/components/shell/page-header";
import { CoachRoom, type CoachJob } from "@/components/coach/coach";
import { jobHeading } from "@/lib/types";
import { PLAN_LIMITS } from "@/lib/pricing";

export const metadata: Metadata = { title: "Interview Coach" };

/**
 * The Interview Coach. The job it practises for defaults to the one you
 * checked most recently; "Change" picks another without leaving the page.
 */
export default async function InterviewCoachPage() {
  const user = await requireUser();
  const analyses = await listAnalyses(user.id);

  /* One entry per job, newest check first. */
  const seen = new Set<string>();
  const jobs: CoachJob[] = [...analyses]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((a) => {
      const key = `${a.job.company ?? ""}|${a.job.title}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((a) => {
      const heading = jobHeading(a.job.company, a.job.title);
      return {
        id: a.id,
        company: heading.title,
        role: heading.subtitle,
        /* The things the job most insists on: required ones first. */
        skills: [...a.skillRows]
          .sort((x, y) => (x.importance === y.importance ? 0 : x.importance === "required" ? -1 : 1))
          .slice(0, 3)
          .map((row) => row.skill),
        questions: a.interview.questions.length,
      };
    });

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
      <PageHeader
        title="Interview Coach"
        line="Practise real interview questions out loud, with feedback on every answer."
      />
      <CoachRoom jobs={jobs} canSpeak={PLAN_LIMITS[user.plan].simulator} />
    </div>
  );
}
