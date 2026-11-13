import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listAnalyses, listApplications } from "@/lib/db/store";
import { cvLibraryOf, statsByDocument } from "@/lib/cv-library";
import { logoFor } from "@/lib/company-logo";
import { jobHeading } from "@/lib/types";
import { relativeTime } from "@/lib/utils";
import { CvPaper } from "@/components/cv/cv-paper";
import { CvActions, CvEditor } from "@/components/cv/cv-document";
import { CompanyMark } from "@/components/ui/company-logo";
import { MatchRing } from "@/components/ui/match-ring";

export const metadata: Metadata = { title: "CV" };

/** One CV: the document itself, what it has been checked against, and what you can do with it. */
export default async function CvDocumentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const [{ id }, { edit }] = await Promise.all([params, searchParams]);
  const user = await requireUser();
  const library = cvLibraryOf(user);
  const doc = library.documents.find((d) => d.id === id);
  if (!doc) notFound();

  const [analyses, applications] = await Promise.all([listAnalyses(user.id), listApplications(user.id)]);
  const stats = statsByDocument(library, analyses, applications).get(doc.id);
  const main = library.mainId === doc.id;
  const source = doc.sourceId ? library.documents.find((d) => d.id === doc.sourceId) : null;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
      <Link
        href="/cv"
        className="focus-ring inline-flex items-center gap-1.5 rounded text-caption font-semibold text-ink-muted hover:text-ink-strong"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        My CVs
      </Link>

      <header className="mt-3 flex flex-wrap items-end justify-between gap-4 pb-6">
        <div className="min-w-0">
          <h1 className="text-balance text-[2rem] font-bold leading-tight tracking-[-0.03em] text-ink-strong sm:text-[2.25rem]">
            {doc.name}
          </h1>
          <p className="mt-1.5 text-body text-ink-muted">
            {main
              ? "Your main CV: every new job check reads this one."
              : doc.tailoredFor
                ? `Tailored for ${doc.tailoredFor.company} · ${doc.tailoredFor.role}`
                : doc.archived
                  ? "Archived."
                  : "In your library."}{" "}
            Updated {relativeTime(doc.updatedAt)}.
            {source ? ` Made from ${source.name}.` : ""}
          </p>
        </div>
        {edit ? null : <CvActions id={doc.id} name={doc.name} main={main} archived={doc.archived} />}
      </header>

      {edit ? (
        <CvEditor id={doc.id} text={doc.text} main={main} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <CvPaper text={doc.text} />
          <aside className="grid min-w-0 grid-cols-1 content-start gap-4">
            <section className="app-card p-5">
              <h2 className="text-lead font-semibold text-ink-strong">Checked against</h2>
              {stats?.analyses.length ? (
                <ul className="mt-3 space-y-2">
                  {stats.analyses.map((a) => {
                    const heading = jobHeading(a.job.company, a.job.title);
                    return (
                      <li key={a.id}>
                        <Link
                          href={`/analysis/${a.id}`}
                          className="focus-ring group flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-accent-soft"
                        >
                          <CompanyMark name={heading.title} logo={logoFor(a.job.company)} size={34} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-caption font-semibold text-ink-strong">{heading.title}</span>
                            <span className="block truncate text-[0.75rem] text-ink-muted">{heading.subtitle}</span>
                          </span>
                          <MatchRing score={a.score} size={40} stroke={5} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-2 text-caption text-ink-muted">
                  {main
                    ? "No job checked yet. Check one and it appears here."
                    : "No job has been checked with this CV. Make it your main CV to check jobs against it."}
                </p>
              )}
              {doc.tailoredFor ? (
                <Link
                  href={`/analysis/${doc.tailoredFor.analysisId}`}
                  className="focus-ring mt-4 inline-flex items-center gap-1.5 rounded text-caption font-semibold text-accent"
                >
                  Open the job it was made for
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              ) : null}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
