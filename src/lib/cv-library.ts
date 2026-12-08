import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type {
  AnalysisResult,
  Application,
  CvDocument,
  CvLibrary,
  ParsedCv,
  StoredCv,
  User,
} from "@/lib/types";

/**
 * The CV library: every CV a person keeps, and the arithmetic over it.
 *
 * `User.cv` is the CV new job checks read. The library is everything else
 * a person wants to keep beside it — other general CVs, versions rewritten
 * for one job, and ones put away. Accounts from before the library have only
 * `User.cv`; `cvLibraryOf` derives a library from it, deterministically, so
 * a page can show it before anything is ever written.
 *
 * Every figure here is counted from stored checks and applications. Where a
 * figure cannot be counted — a tailored version no check has read — it is
 * absent, not estimated.
 */

/** Stable for the same text, so a derived document keeps its id across renders. */
export function docIdFor(text: string): string {
  return `cv_${createHash("sha1").update(text).digest("hex").slice(0, 12)}`;
}

export function newDocId(): string {
  return `cv_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

/** "alex-morgan-cv.pdf" → "Alex Morgan CV". */
export function nameFromFile(fileName: string): string {
  if (!fileName || fileName === "pasted-cv.txt") return "Pasted CV";
  const base = fileName.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[-_]+/g, " ").trim();
  if (!base) return "My CV";
  return base
    .split(/\s+/)
    .map((word) =>
      /^(cv|uk|us|eu)$/i.test(word) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

export function documentFromCv(cv: StoredCv, overrides: Partial<CvDocument> = {}): CvDocument {
  return {
    id: docIdFor(cv.text),
    name: nameFromFile(cv.fileName),
    kind: "master",
    archived: false,
    fileName: cv.fileName,
    createdAt: cv.uploadedAt,
    updatedAt: cv.uploadedAt,
    text: cv.text,
    parsed: cv.parsed,
    tailoredFor: null,
    sourceId: null,
    ...overrides,
  };
}

export function cvFromDocument(doc: CvDocument): StoredCv {
  return { fileName: doc.fileName, uploadedAt: doc.updatedAt, text: doc.text, parsed: doc.parsed };
}

/**
 * The library as it stands, with `User.cv` always represented.
 *
 * The CV can still be replaced outside the library — onboarding, the
 * profile page, the job-check form — and those paths write `User.cv` only.
 * When the main document no longer matches it, the current CV is found in
 * (or added to) the library and made main. The previous main stays.
 */
export function cvLibraryOf(user: Pick<User, "cv" | "cvLibrary">): CvLibrary {
  const stored = user.cvLibrary ?? { mainId: null, documents: [] };
  let documents = [...stored.documents];
  let mainId = stored.mainId;

  if (!user.cv) return { mainId: null, documents };

  const main = documents.find((doc) => doc.id === mainId);
  if (!main || main.text !== user.cv.text) {
    const same = documents.find((doc) => doc.text === user.cv!.text);
    if (same) {
      mainId = same.id;
    } else {
      const doc = documentFromCv(user.cv);
      documents = [doc, ...documents.filter((d) => d.id !== doc.id)];
      mainId = doc.id;
    }
  }
  return { mainId, documents };
}

/**
 * The library without one document — its text gone, not hidden. Versions
 * tailored from it stay and stop naming it as their source; if it was the
 * main CV, there is no main CV until another is chosen.
 */
export function withoutDocument(library: CvLibrary, id: string | null): CvLibrary {
  if (!id) return library;
  return {
    mainId: library.mainId === id ? null : library.mainId,
    documents: library.documents
      .filter((doc) => doc.id !== id)
      .map((doc) => (doc.sourceId === id ? { ...doc, sourceId: null } : doc)),
  };
}

/* ---------------------------------------------------------- Attribution --- */

/**
 * Which library document a check read.
 *
 * Checks made since the library record it (`cvId`). Older ones carry only
 * the file name the CV had; those go to the document with that file name,
 * the main one first, and failing that to the main CV — before the library
 * an account had exactly one CV, so the main one is the honest owner.
 */
export function ownerOf(analysis: AnalysisResult, library: CvLibrary): string | null {
  if (analysis.cvId && library.documents.some((d) => d.id === analysis.cvId)) return analysis.cvId;
  const byFile = library.documents.filter((d) => d.fileName === analysis.cvSnapshot.fileName);
  return (byFile.find((d) => d.id === library.mainId) ?? byFile[0])?.id ?? library.mainId;
}

export interface CvStats {
  analyses: AnalysisResult[];
  applications: Application[];
  /** Mean score of the checks this CV was read in; null when none were. */
  average: number | null;
  latest: AnalysisResult | null;
}

export function statsByDocument(
  library: CvLibrary,
  analyses: AnalysisResult[],
  applications: Application[],
): Map<string, CvStats> {
  const map = new Map<string, CvStats>();
  for (const doc of library.documents) {
    map.set(doc.id, { analyses: [], applications: [], average: null, latest: null });
  }
  const owner = new Map<string, string>();
  for (const analysis of analyses) {
    const id = ownerOf(analysis, library);
    if (!id || !map.has(id)) continue;
    owner.set(analysis.id, id);
    map.get(id)!.analyses.push(analysis);
  }
  for (const application of applications) {
    const id = application.analysisId ? owner.get(application.analysisId) : undefined;
    if (id) map.get(id)!.applications.push(application);
  }
  for (const stats of map.values()) {
    stats.analyses.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    stats.latest = stats.analyses[0] ?? null;
    stats.average = stats.analyses.length
      ? Math.round(stats.analyses.reduce((sum, a) => sum + a.score, 0) / stats.analyses.length)
      : null;
  }
  return map;
}

/* ------------------------------------------------------------- Insights --- */

export interface CvInsights {
  /** Across every check — the same figure the dashboard shows. */
  average: number | null;
  /** Scores oldest first, for the line. */
  series: number[];
  /**
   * The later half of the checks against the earlier half, in points.
   * Null under four checks: two against two is the least that is a trend.
   */
  shift: number | null;
  strengths: { skill: string; count: number }[];
  improve: { skill: string; count: number; kind: "listed" | "missing" | "similar" }[];
  checks: number;
}

/**
 * What the checks say about the CV, counted across all of them.
 *
 * A strength is a requirement the CV proved in a job, counted by how many
 * checked jobs asked for it. An area to improve is a required one the CV
 * listed without showing, showed only something similar to, or did not
 * mention — the most often asked for first.
 */
export function insightsFrom(analyses: AnalysisResult[]): CvInsights {
  const ordered = [...analyses].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const scores = ordered.map((a) => a.score);
  const average = scores.length ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length) : null;
  let shift: number | null = null;
  if (scores.length >= 4) {
    const half = Math.floor(scores.length / 2);
    const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;
    shift = Math.round(mean(scores.slice(-half)) - mean(scores.slice(0, half)));
  }

  const strong = new Map<string, { skill: string; count: number }>();
  const weak = new Map<string, { skill: string; count: number; kind: CvInsights["improve"][number]["kind"] }>();
  for (const analysis of ordered) {
    const seen = new Set<string>();
    for (const row of analysis.skillRows) {
      const key = (row.canonical || row.skill).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      if (row.match === "strong") {
        const entry = strong.get(key) ?? { skill: row.skill, count: 0 };
        entry.count += 1;
        strong.set(key, entry);
      } else if (row.importance === "required") {
        const kind = row.match === "missing" ? "missing" : row.match === "needs-evidence" ? "listed" : "similar";
        const entry = weak.get(key) ?? { skill: row.skill, count: 0, kind };
        entry.count += 1;
        weak.set(key, entry);
      }
    }
  }
  const byCount = <T extends { count: number }>(a: T, b: T) => b.count - a.count;
  return {
    average,
    series: scores,
    shift,
    strengths: [...strong.values()].sort(byCount).slice(0, 3),
    improve: [...weak.values()].sort(byCount).slice(0, 3),
    checks: scores.length,
  };
}

/* ------------------------------------------------------------ Helpers --- */

export function withParsed(doc: CvDocument, text: string, parsed: ParsedCv): CvDocument {
  return { ...doc, text, parsed, updatedAt: new Date().toISOString() };
}
