import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses, listApplications } from "@/lib/db/store";
import { dashboardAction } from "@/lib/next-action";
import { STAGE_LABEL, jobHeading, type MatchStrength } from "@/lib/types";
import { Hub, type HubJob } from "@/components/desk/hub";

export const metadata: Metadata = { title: "Home" };

/**
 * Home: the hub.
 *
 * Three rows of tiles — the next move, your jobs, the tools. Everything a
 * tile shows is read from what the account already holds; nothing on this
 * screen is computed for it alone, which is what keeps its figures the
 * same figures the rest of the product shows.
 */
export default async function HomePage() {
  const user = await requireUser();
  const [analyses, applications] = await Promise.all([
    listAnalyses(user.id),
    listApplications(user.id),
  ]);

  const action = dashboardAction(user, analyses, applications);
  const byId = new Map(analyses.map((a) => [a.id, a]));
  const linked = new Set(applications.map((a) => a.analysisId).filter(Boolean));

  /*
   * One tile per job.
   *
   * Checking the same job twice is normal and must not put two identical
   * cards in the rail — a row of repeats is what made this product look
   * machine-made once before. The newest record of a job wins.
   */
  const seen = new Set<string>();
  const unique = (company: string | null | undefined, role: string) => {
    const key = `${company ?? ""}|${role}`.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };

  type Ranked = HubJob & { rank: number };

  const tracked: Ranked[] = [...applications]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .filter((a) => unique(a.company, a.role))
    .map((a) => {
      const analysis = a.analysisId ? byId.get(a.analysisId) : undefined;
      const heading = jobHeading(a.company, a.role);
      return {
        id: a.id,
        href: analysis ? `/cv?lens=${analysis.id}` : `/applications/${a.id}`,
        name: heading.title,
        role: heading.subtitle,
        stage: STAGE_LABEL[a.stage],
        score: analysis ? analysis.score : a.score,
        states: analysis ? analysis.skillRows.map((row) => row.match) : [],
        /* Jobs you can open onto your CV come first, best match first. */
        rank: analysis ? 1000 + analysis.score : 0,
      };
    });

  /* A job that was checked but never saved to the tracker is still a job. */
  const loose: Ranked[] = analyses
    .filter((a) => !linked.has(a.id))
    .filter((a) => unique(a.job.company, a.job.title))
    .map((a) => {
      const heading = jobHeading(a.job.company, a.job.title);
      return {
        id: a.id,
        href: `/cv?lens=${a.id}`,
        name: heading.title,
        role: heading.subtitle,
        stage: "Checked",
        score: a.score,
        states: a.skillRows.map((row) => row.match),
        rank: 1000 + a.score,
      };
    });

  const jobs: HubJob[] = [...tracked, ...loose]
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 14)
    .map((job) => ({
      id: job.id,
      href: job.href,
      name: job.name,
      role: job.role,
      stage: job.stage,
      score: job.score,
      states: job.states,
    }));

  /* The CV tile wears the marks of the job you last checked. */
  const latest = [...analyses].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const cvMarks: MatchStrength[] = latest ? latest.skillRows.map((row) => row.match) : [];

  return (
    <Hub
      firstName={user.name.split(" ")[0]}
      action={action}
      jobs={jobs}
      cvMarks={cvMarks}
      cvJobName={latest ? jobHeading(latest.job.company, latest.job.title).title : null}
    />
  );
}
