import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses, listApplications } from "@/lib/db/store";
import { buildLens, parseCvBlocks, type Lens } from "@/lib/lens";
import { BAND_LABEL, STAGE_LABEL, jobHeading } from "@/lib/types";
import { Desk, type LensChip } from "@/components/desk/desk";
import { logoFor } from "@/lib/company-logo";

export const metadata: Metadata = { title: "Your CV" };

/**
 * Home.
 *
 * Your CV, and whichever job you are looking at it through.
 *
 * The lens is a query parameter rather than a path or a piece of client
 * state, for the same reason the application filters are links: the view
 * is then shareable, bookmarkable and rendered on the server, and
 * switching lens is a navigation the back button understands.
 */
export default async function CvHome({
  searchParams,
}: {
  searchParams: Promise<{ lens?: string }>;
}) {
  const user = await requireUser();
  if (!user.cv) redirect("/profile");

  const { lens: wanted } = await searchParams;
  const [analyses, applications] = await Promise.all([
    listAnalyses(user.id),
    listApplications(user.id),
  ]);

  /*
   * One lens per job, newest check first.
   *
   * Checking the same job twice is normal — you rewrite a line and look
   * again — and it must not put two identical lenses side by side. The
   * newest check of a job is the one that describes the CV as it is now.
   */
  const seen = new Set<string>();
  const unique = [...analyses]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((a) => {
      const key = `${a.job.company ?? ""}|${a.job.title}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  const active = unique.find((a) => a.id === wanted) ?? unique[0] ?? null;

  const lens: Lens = active
    ? buildLens(user.cv.text, active)
    : {
        blocks: parseCvBlocks(user.cv.text),
        marks: [],
        requirements: [],
        counts: { total: 0, shown: 0, similar: 0, listed: 0, missing: 0, rewrites: 0 },
      };

  const chips: LensChip[] = unique.map((a) => {
    const heading = jobHeading(a.job.company, a.job.title);
    return {
      id: a.id,
      name: heading.title,
      role: heading.subtitle,
      score: a.score,
      logo: logoFor(a.job.company),
    };
  });

  const application = active
    ? applications.find((item) => item.analysisId === active.id)
    : undefined;

  return (
    <Desk
      /* A new lens is a new reading of the page, so the marks draw in again. */
      key={active?.id ?? "plain"}
      firstName={user.name.split(" ")[0]}
      lens={lens}
      chips={chips}
      active={
        active
          ? {
              id: active.id,
              name: jobHeading(active.job.company, active.job.title).title,
              role: jobHeading(active.job.company, active.job.title).subtitle,
              score: active.score,
              logo: logoFor(active.job.company),
              band: BAND_LABEL[active.band],
              stage: application ? STAGE_LABEL[application.stage] : null,
              /* The marks describe the CV as it was when the job was checked. */
              stale: active.createdAt < user.cv.uploadedAt,
            }
          : null
      }
    />
  );
}
