import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis, listApplications } from "@/lib/db/store";
import { cvLibraryOf } from "@/lib/cv-library";
import { PLAN_LIMITS } from "@/lib/pricing";
import { buildWorkspace } from "@/lib/analysis/workspace-data";
import { AnalysisWorkspace } from "@/components/analysis-workspace/workspace";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const user = await requireUser();
  const analysis = await findAnalysis(id, user.id);
  return {
    title: analysis ? `X-Ray · ${analysis.job.company} · ${analysis.job.title}` : "Application X-Ray",
  };
}

/**
 * The CV analysis for one job.
 *
 * Built from the stored check alone: the verdict, the ranked findings, the
 * requirement-by-requirement reading, the line rewrites and the marked-up
 * CV all come from what the engine recorded when the job was checked (see
 * src/lib/analysis/workspace-data.ts, which the public example shares). The
 * CV the improvements are applied to is the one chosen in My CVs
 * (`?cv=<id>`), or the main CV.
 */
export default async function AnalysisPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cv?: string }>;
}) {
  const [{ id }, { cv: wantedCv }] = await Promise.all([params, searchParams]);
  const user = await requireUser();
  const analysis = await findAnalysis(id, user.id);
  if (!analysis) notFound();
  const applications = await listApplications(user.id);

  const library = cvLibraryOf(user);
  const source =
    library.documents.find((d) => d.id === wantedCv) ??
    library.documents.find((d) => d.id === library.mainId) ??
    null;
  const application = applications.find((a) => a.analysisId === analysis.id) ?? null;

  const { data, lens } = buildWorkspace({
    analysis,
    cvText: source?.text ?? user.cv?.text ?? "",
    source: source
      ? {
          id: source.id,
          name: source.name,
          text: source.text,
          main: source.id === library.mainId,
          changedSinceCheck: source.updatedAt > analysis.createdAt,
        }
      : null,
    canRewrite: PLAN_LIMITS[user.plan].cvRewrite,
    stage: application?.stage ?? null,
  });

  return <AnalysisWorkspace data={data} lens={lens} />;
}
