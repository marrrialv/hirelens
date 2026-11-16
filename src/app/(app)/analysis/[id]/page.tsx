import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { findAnalysis, listApplications } from "@/lib/db/store";
import { triage, type TriagedFinding } from "@/lib/analysis/triage";
import { buildLens, blockIdForQuote, parseCvBlocks } from "@/lib/lens";
import { cvLibraryOf } from "@/lib/cv-library";
import { logoFor } from "@/lib/company-logo";
import { PLAN_LIMITS } from "@/lib/pricing";
import { BAND_LABEL, BAND_SENTENCE, jobHeading, type SkillMatchRow } from "@/lib/types";
import {
  AnalysisWorkspace,
  type Priority,
  type RequirementItem,
  type Suggestion,
  type WorkspaceData,
} from "@/components/analysis-workspace/workspace";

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

/*
 * How the priorities are ranked, stated once so it can be argued with.
 *
 * Importance first: a required thing outranks a nice-to-have. Then what can
 * be done about it: points a rewrite can win back count in full, points
 * lost to experience the CV does not show count for less — they matter, but
 * no sentence fixes them, so they should not crowd out the work that does.
 * A finding with no line of the job ad behind it is ranked lower: we are
 * less sure what the employer meant.
 */
function priorityScore(f: TriagedFinding) {
  const importance = f.required ? 1 : 0.55;
  const impact = f.track === "rewrite" ? f.points + f.cost * 0.4 : f.cost * 0.6;
  const confidence = f.listing ? 1 : 0.7;
  return importance * impact * confidence;
}

const MENTIONED: SkillMatchRow["match"][] = ["partial", "needs-evidence", "weak"];

/**
 * The CV analysis for one job.
 *
 * Built from the stored check alone: the verdict, the ranked findings, the
 * requirement-by-requirement reading, the line rewrites and the marked-up
 * CV all come from what the engine recorded when the job was checked. The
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

  const heading = jobHeading(analysis.job.company, analysis.job.title);
  const t = triage(analysis);
  const library = cvLibraryOf(user);
  const source =
    library.documents.find((d) => d.id === wantedCv) ??
    library.documents.find((d) => d.id === library.mainId) ??
    null;
  const cvText = source?.text ?? user.cv?.text ?? "";
  const blocks = parseCvBlocks(cvText);
  const lens = buildLens(cvText, analysis);

  /* ---------------------------------------------------------- Priorities */
  const priorities: Priority[] = [...t.rewrites, ...t.gaps]
    .sort((a, b) => priorityScore(b) - priorityScore(a))
    .map((f, index) => ({
      id: f.id,
      rank: index + 1,
      title: f.title.charAt(0).toUpperCase() + f.title.slice(1),
      required: f.required,
      track: f.track,
      points: Math.round(f.points * 10) / 10,
      cost: Math.round(f.cost * 10) / 10,
      minutes: f.minutes,
      listing: f.listing?.quote ?? null,
      cv: f.cv?.quote ?? null,
      cvWhere: f.cv?.locator ?? null,
      cvSummary: f.cvSummary,
      reading: f.reading,
      fix: f.fix,
      alsoCovers: f.alsoCovers,
      blockId: blockIdForQuote(blocks, f.cv?.quote),
      state: f.state,
    }));

  /* -------------------------------------------------------- Requirements */
  const seen = new Set<string>();
  const requirements: RequirementItem[] = analysis.skillRows
    .filter((row) => {
      const key = (row.canonical || row.skill).toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((row, index) => {
      const group: RequirementItem["group"] =
        row.importance === "preferred"
          ? "nice"
          : row.match === "strong"
            ? "demonstrated"
            : MENTIONED.includes(row.match)
              ? "mentioned"
              : "missing";
      const evidence = row.candidateEvidence
        .filter((e) => e.quote?.trim())
        .map((e) => ({ quote: e.quote, where: e.locator, blockId: blockIdForQuote(blocks, e.quote) }));
      return {
        id: `${index}-${row.canonical || row.skill}`,
        skill: row.skill.charAt(0).toUpperCase() + row.skill.slice(1),
        required: row.importance === "required",
        match: row.match,
        group,
        asked: row.requirement?.quote ?? null,
        assessment: row.assessment,
        gap: row.gap,
        facets: row.facets ?? [],
        evidence,
      };
    });

  /*
   * Counted from the same list, in the same groups, as the requirement
   * explorer below — so the overview's "2 shown" is the explorer's "2".
   * Nice-to-haves are their own group in both places.
   */
  const counts = {
    demonstrated: requirements.filter((r) => r.group === "demonstrated").length,
    partial: requirements.filter((r) => r.group === "mentioned").length,
    missing: requirements.filter((r) => r.group === "missing").length,
    nice: requirements.filter((r) => r.group === "nice").length,
    total: requirements.length,
  };

  /* ---------------------------------------------------------- Suggestions */
  const norm = (s: string) => s.toLowerCase().replace(/^\s*[-•*–]\s+/, "").replace(/\s+/g, " ").trim();
  const sourceLines = cvText.split("\n").map(norm);
  const suggestions: Suggestion[] = analysis.cvSuggestions
    .filter((s) => s.recommended.trim() !== s.original.trim())
    .map((s, index) => ({
      key: `s${index}-${s.original.slice(0, 24)}`,
      original: s.original,
      recommended: s.recommended,
      why: s.why,
      needsInput: s.needsInput,
      inputNeeded: s.inputNeeded,
      /* The line must still be in the CV the changes will be applied to. */
      found: sourceLines.some((line) => line.includes(norm(s.original).slice(0, 60))),
      blockId: blockIdForQuote(blocks, s.original),
    }));

  /* Gaps the person may simply have left out: listed but not shown in a job. */
  const additions = t.rewrites
    .filter((f) => f.state === "claimed" || !f.cv)
    .slice(0, 4)
    .map((f) => ({ id: f.id, skill: f.title, fix: f.fix, required: f.required }));

  const roles = blocks
    .filter((b) => b.kind === "role")
    .map((b) => ({ blockId: b.id, label: b.text }));

  const application = applications.find((a) => a.analysisId === analysis.id) ?? null;

  const data: WorkspaceData = {
    id: analysis.id,
    company: heading.title,
    role: heading.subtitle,
    location: analysis.job.location,
    logo: logoFor(analysis.job.company),
    score: analysis.score,
    band: BAND_LABEL[analysis.band],
    bandSentence: BAND_SENTENCE[analysis.band],
    verdict: t.verdict,
    counts,
    shortBy: 100 - analysis.score,
    recoverable: t.recoverable,
    warnings: analysis.job.warnings ?? [],
    /* Fewer than four requirements read from the ad is too little to rank confidently. */
    lowConfidence: analysis.skillRows.length < 4,
    priorities,
    requirements,
    suggestions,
    additions,
    roles,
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
    dimensions: analysis.dimensions,
  };

  return <AnalysisWorkspace data={data} lens={lens} />;
}
