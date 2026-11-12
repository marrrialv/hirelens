import type { Metadata } from "next";
import { MessageSquare, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses, listSimulations } from "@/lib/db/store";
import { HeroAction, ScreenHero } from "@/components/desk/screen-hero";
import { PracticeGrid, type PracticeJob } from "@/components/desk/practice-grid";
import { jobHeading } from "@/lib/types";
import { relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Practise interviews" };

/**
 * The practice room.
 *
 * One tile per job you have checked. Each opens the interview simulator
 * for that job, with the questions drawn from that job's own ad and your
 * CV — not a generic bank — so the tile says how many there are and how
 * well you did last time.
 */
export default async function InterviewIndexPage() {
  const user = await requireUser();
  const [analyses, simulations] = await Promise.all([
    listAnalyses(user.id),
    listSimulations(user.id),
  ]);

  /* One tile per job, newest check first. */
  const seen = new Set<string>();
  const jobs: PracticeJob[] = [...analyses]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((a) => {
      const key = `${a.job.company ?? ""}|${a.job.title}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((a) => {
      const sessions = simulations
        .filter((s) => s.analysisId === a.id)
        .sort((x, y) => y.startedAt.localeCompare(x.startedAt));
      const best = sessions
        .flatMap((s) => s.turns)
        .reduce((max, turn) => Math.max(max, turn.evaluation.overall), 0);
      const heading = jobHeading(a.job.company, a.job.title);
      return {
        id: a.id,
        href: `/interview/${a.id}`,
        name: heading.title,
        role: heading.subtitle,
        questions: a.interview.questions.length,
        best: best > 0 ? best : null,
        last: sessions[0] ? relativeTime(sessions[0].startedAt) : null,
      };
    });

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <ScreenHero
        tint="lavender"
        icon={MessageSquare}
        title="Practise your interviews"
        line={
          jobs.length
            ? "Pick a job. You get the questions it is most likely to ask, then you answer them out loud and hear how you did."
            : "Check a job first. The questions come from that job's own ad and your CV, not from a list everyone gets."
        }
        actions={
          jobs.length ? null : (
            <HeroAction href="/analyze">
              <Plus className="size-4" aria-hidden />
              Check a job
            </HeroAction>
          )
        }
      />

      {jobs.length ? <PracticeGrid jobs={jobs} /> : null}
    </div>
  );
}
