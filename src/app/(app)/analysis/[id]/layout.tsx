import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis } from "@/lib/db/store";
import { AnalysisToolbar } from "@/components/analysis/analysis-toolbar";
import { logoFor } from "@/lib/company-logo";

/**
 * The analysis shell.
 *
 * One floating glass toolbar, and the content underneath it. That is the whole
 * chrome.
 *
 * ## What was here
 *
 * A decorative gradient band — two radial washes over a vertical gradient —
 * carrying the company name at `h2`, the role, the location, the compensation,
 * the analysis date, a source link and two buttons; then a row of underlined
 * tabs below it. Roughly 190px of furniture above every analysis, restating a
 * job title the page then stated again.
 *
 * The metadata was not lost, it was misplaced: location and compensation are
 * facts about the *listing*, and they belong on the Company view with the rest
 * of what is known about the employer, not above a score.
 *
 * ## Why the toolbar floats
 *
 * The page scrolls under it. That is the layering an app has and a document
 * does not — and it is the difference between chrome that frames the content
 * and chrome that pushes it down. `sticky` rather than `fixed` so it settles
 * below the main navigation instead of fighting it for the top of the window.
 */
export default async function AnalysisLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const analysis = await findAnalysis(id, user.id);
  if (!analysis) notFound();

  return (
    <div className="pb-24">
      <AnalysisToolbar
        id={analysis.id}
        company={analysis.job.company}
        logo={logoFor(analysis.job.company)}
        role={analysis.job.title}
        /* Back goes to the CV, still looking through this job — the
           breakdown is a detail of the lens, not a place of its own. */
        backHref={`/cv?lens=${analysis.id}`}
      />
      {/* The width of every other screen the hub opens, so moving between
          them never shifts the page's edges. */}
      <div className="mx-auto w-full max-w-[1180px] px-4 pt-5 sm:px-6 sm:pt-6 lg:px-8">{children}</div>
    </div>
  );
}
