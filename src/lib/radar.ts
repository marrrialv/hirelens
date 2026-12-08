import type { JobLead, ParsedCv, ScoreBand } from "@/lib/types";
import { parseJob } from "@/lib/parsing/job-parser";
import { normalisePastedText } from "@/lib/parsing/lines";
import { bandFor, scoreApplication } from "@/lib/scoring/engine";

/**
 * The opportunity radar: every job waiting in the inbox, scored against the
 * CV before anyone spends an analysis on it.
 *
 * ## The figure is the X-Ray's, not an estimate of it
 *
 * Opening a lead sends its captured text to the analyse route as a paste —
 * trimmed, cleaned by `normalisePastedText`, parsed with no URL, and scored
 * against the stored CV. This does exactly that and nothing else, so the
 * number on the inbox row is the number the X-Ray will open with. A radar
 * that disagreed with the analysis it leads to would teach people to ignore
 * one of them.
 *
 * ## It costs nothing
 *
 * The engine is deterministic: no model call, no allowance spent. That is the
 * point — ranking twenty overnight roles must not cost twenty analyses.
 *
 * ## It refuses what the X-Ray refuses
 *
 * The analyse route will not score text under 240 characters or a listing
 * with no requirements, because every figure derived from nothing looks as
 * confident as a real one. A lead like that is marked unreadable here, not
 * given a number.
 */

export interface LeadFit {
  leadId: string;
  /** Null when the X-Ray would refuse the listing. */
  score: number | null;
  band: ScoreBand | null;
  /** Requirements the listing states, as the X-Ray would read them. */
  requirements: number;
  /** Required items a role on the CV shows, out of all required. */
  required: { shown: number; total: number };
  /** A few required items the CV shows, in the listing's words. */
  shows: string[];
  /** A few required items not on the CV at all. */
  missing: string[];
}

/** The analyse route's own floor for a listing (src/app/api/analyze/route.ts). */
const MIN_LISTING_CHARS = 240;
const NAMED = 3;

/** The exact text the analyse route would score for this lead. */
function analysedText(lead: JobLead): string {
  return normalisePastedText(lead.data.text.trim()).trim();
}

export function fitOf(lead: JobLead, cv: ParsedCv): LeadFit {
  const unreadable: LeadFit = {
    leadId: lead.id,
    score: null,
    band: null,
    requirements: 0,
    required: { shown: 0, total: 0 },
    shows: [],
    missing: [],
  };
  const text = analysedText(lead);
  if (text.length < MIN_LISTING_CHARS) return unreadable;

  const job = parseJob(text, null);
  if (!job.requirements.length) return unreadable;

  const breakdown = scoreApplication(job, cv);
  const required = breakdown.skillRows.filter((row) => row.importance === "required");
  return {
    leadId: lead.id,
    score: breakdown.score,
    band: bandFor(breakdown.score),
    requirements: job.requirements.length,
    required: {
      shown: required.filter((row) => row.match === "strong").length,
      total: required.length,
    },
    shows: required.filter((row) => row.match === "strong").slice(0, NAMED).map((row) => row.skill),
    missing: required.filter((row) => row.match === "missing").slice(0, NAMED).map((row) => row.skill),
  };
}

export type RadarOrder = "fit" | "newest";

/**
 * Leads with their fit, best first — or newest first, when asked.
 *
 * Unreadable leads go last in fit order: they cannot be ranked, and putting
 * them first would make the queue's top row its least informative one. Ties
 * fall back to newest, so the order is stable between visits.
 */
export function rankLeads(leads: JobLead[], cv: ParsedCv, order: RadarOrder = "fit"): { lead: JobLead; fit: LeadFit }[] {
  const ranked = leads.map((lead) => ({ lead, fit: fitOf(lead, cv) }));
  const newest = (a: JobLead, b: JobLead) => b.capturedAt.localeCompare(a.capturedAt);
  return ranked.sort((a, b) => {
    if (order === "fit") {
      const gap = (b.fit.score ?? -1) - (a.fit.score ?? -1);
      if (gap) return gap;
    }
    return newest(a.lead, b.lead);
  });
}
