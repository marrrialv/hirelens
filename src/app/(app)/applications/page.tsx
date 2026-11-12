import type { Metadata } from "next";
import { LayoutGrid, Layers, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses, listApplications } from "@/lib/db/store";
import { HeroAction, ScreenHero } from "@/components/desk/screen-hero";
import { JobsBoard, type BoardJob } from "@/components/desk/jobs-board";
import { STAGE_LABEL, jobHeading, type Stage } from "@/lib/types";

export const metadata: Metadata = { title: "Your jobs" };

/*
 * Filters are groups, not raw stages.
 *
 * There are eight stages, and nobody thinks "show me my assessments"; they
 * think "what am I waiting on" and "what is live". Every stage belongs to
 * exactly one of these.
 */
const GROUPS: { key: string; label: string; stages: Stage[] }[] = [
  { key: "preparing", label: "Not sent", stages: ["saved", "preparing"] },
  { key: "waiting", label: "Waiting", stages: ["applied"] },
  { key: "interviewing", label: "Interviewing", stages: ["assessment", "interview", "final"] },
  { key: "offers", label: "Offers", stages: ["offer"] },
  { key: "rejected", label: "Rejected", stages: ["rejected"] },
];

/**
 * Your jobs: the tracker, as cards.
 *
 * The same card as the job rail on the hub, so a job looks the same
 * wherever you meet it — its colour, its marks on your CV, its stage and
 * its score. Opening one goes to its tracking record, where its stage,
 * notes and timeline live.
 */
export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string }>;
}) {
  const user = await requireUser();
  const { stage } = await searchParams;
  const [applications, analyses] = await Promise.all([
    listApplications(user.id),
    listAnalyses(user.id),
  ]);
  const byId = new Map(analyses.map((a) => [a.id, a]));

  /* One card per job, newest record first — a repeat is never two cards. */
  const seen = new Set<string>();
  const jobs: BoardJob[] = [...applications]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .filter((a) => {
      const key = `${a.company}|${a.role}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((a) => {
      const analysis = a.analysisId ? byId.get(a.analysisId) : undefined;
      const heading = jobHeading(a.company, a.role);
      return {
        id: a.id,
        href: `/applications/${a.id}`,
        name: heading.title,
        role: heading.subtitle,
        stage: STAGE_LABEL[a.stage],
        score: analysis ? analysis.score : a.score,
        states: analysis ? analysis.skillRows.map((row) => row.match) : [],
        group: GROUPS.find((g) => g.stages.includes(a.stage))?.key ?? "preparing",
      };
    });

  const open = jobs.filter((j) => j.group !== "rejected").length;
  const talking = jobs.filter((j) => j.group === "interviewing" || j.group === "offers").length;

  const line = jobs.length
    ? talking
      ? `${open} still open. ${talking} ${talking === 1 ? "has" : "have"} reached an interview or further.`
      : `${open} still open. None has reached an interview yet.`
    : "Nothing tracked yet. Check a job and it lands here, with its score and where it stands.";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <ScreenHero
        tint="mint"
        icon={Layers}
        title="Track your jobs"
        line={line}
        actions={
          <>
            <HeroAction href="/analyze">
              <Plus className="size-4" aria-hidden />
              Check a job
            </HeroAction>
            <HeroAction href="/applications/board" quiet>
              <LayoutGrid className="size-4" aria-hidden />
              Board view
            </HeroAction>
          </>
        }
      />

      <JobsBoard
        jobs={jobs}
        groups={GROUPS.map(({ key, label }) => ({ key, label }))}
        initial={stage ?? null}
      />
    </div>
  );
}
