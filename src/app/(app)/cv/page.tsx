import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Dna } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses, listApplications } from "@/lib/db/store";
import { cvLibraryOf, insightsFrom, statsByDocument } from "@/lib/cv-library";
import { logoFor } from "@/lib/company-logo";
import { jobHeading } from "@/lib/types";
import { PageHeader } from "@/components/shell/page-header";
import { CvLibraryView, type LibraryDoc, type LibraryJob } from "@/components/cv/cv-library";

export const metadata: Metadata = { title: "My CVs" };

/**
 * My CVs: every CV the person keeps, how each one performs, and what the
 * checks say about them.
 *
 * The marked-up reading of a CV against one job used to live here, at
 * `/cv?lens=<check>`. It is part of that job's analysis now; old links go
 * straight to it.
 */
export default async function MyCvsPage({
  searchParams,
}: {
  searchParams: Promise<{ lens?: string }>;
}) {
  const { lens } = await searchParams;
  if (lens) redirect(`/analysis/${encodeURIComponent(lens)}#full-cv`);

  const user = await requireUser();
  const [analyses, applications] = await Promise.all([
    listAnalyses(user.id),
    listApplications(user.id),
  ]);
  const library = cvLibraryOf(user);
  const stats = statsByDocument(library, analyses, applications);
  const names = new Map(library.documents.map((d) => [d.id, d.name]));

  const docs: LibraryDoc[] = library.documents.map((doc) => {
    const s = stats.get(doc.id);
    return {
      id: doc.id,
      name: doc.name,
      kind: doc.kind,
      archived: doc.archived,
      main: doc.id === library.mainId,
      fileName: doc.fileName,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      text: doc.text,
      tailoredFor: doc.tailoredFor,
      sourceName: doc.sourceId ? (names.get(doc.sourceId) ?? null) : null,
      stats: {
        average: s?.average ?? null,
        checks: s?.analyses.length ?? 0,
        /* One per job: the same job tracked twice is still one application. */
        applications: new Set(s?.applications.map((a) => `${a.company}|${a.role}`.toLowerCase())).size,
        latestId: s?.latest?.id ?? null,
      },
    };
  });

  /* The jobs a version can be made for: one per job, newest check first. */
  const seen = new Set<string>();
  const jobs: LibraryJob[] = [...analyses]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((a) => {
      const key = `${a.job.company ?? ""}|${a.job.title}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((a) => {
      const heading = jobHeading(a.job.company, a.job.title);
      return { id: a.id, company: heading.title, role: heading.subtitle, score: a.score, logo: logoFor(a.job.company) };
    });

  const insights = insightsFrom(analyses);

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
      <PageHeader
        title="My CVs"
        line="Manage your CVs, see how each one performs, and make versions for different jobs."
        actions={
          /* Career DNA's way in on a phone, where it has no tab of its own. */
          <Link
            href="/dna"
            className="focus-ring pressable inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-caption font-semibold text-ink-strong"
          >
            <Dna className="size-4 text-accent" aria-hidden />
            Career DNA
          </Link>
        }
      />
      <CvLibraryView
        docs={docs}
        jobs={jobs}
        insights={insights}
        improveHref={jobs[0] ? `/analysis/${jobs[0].id}#improve` : null}
      />
    </div>
  );
}
