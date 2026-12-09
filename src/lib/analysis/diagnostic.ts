import type {
  AnalysisResult,
  EvidenceRef,
  Improvement,
  MatchStrength,
  SkillMatchRow,
} from "@/lib/types";
import { involvementReading } from "@/lib/analysis/involvement";

/**
 * The diagnostic view-model.
 *
 * The analysis already holds everything needed to tell a candidate where they
 * stand — scores, per-requirement matches, the listing line that created each
 * requirement, the CV line that answers it, and the modelled points each fix is
 * worth. What it lacked was a *reading* of all that: the page rendered fifteen
 * independent panels and left the candidate to work out which three facts
 * actually mattered.
 *
 * This module does that reading once, on the server, so every section of the
 * page is a view onto the same conclusions rather than its own interpretation.
 *
 * Two rules hold throughout, and they are the reason this is a module and not
 * JSX scattered through components:
 *
 * 1. **Nothing is invented.** Every field traces to a score the engine computed
 *    or a line someone actually wrote. Where a reviewer's reaction is described
 *    it is hedged and tied to the specific requirement that provoked it — the
 *    product does not have access to real recruiters and must not imply it.
 * 2. **Nothing is asserted that the data cannot support.** Sections return
 *    empty rather than padded; the UI hides an empty section instead of filling
 *    it with encouragement.
 */

/* ------------------------------------------------------------- The verdict --- */

export type ImpactLevel = "critical" | "high" | "medium" | "low";

/**
 * All four say "impact".
 *
 * `critical` alone read as "Critical" beside "Medium impact" and "Low impact" —
 * one label naming a severity and the others naming a severity *of something*.
 * Side by side in the same column that reads as two different scales.
 */
export const IMPACT_LABEL: Record<ImpactLevel, string> = {
  critical: "Critical impact",
  high: "High impact",
  medium: "Medium impact",
  low: "Low impact",
};

/**
 * Impact as a `Badge` tone.
 *
 * `risks.tsx` and `improvements.tsx` each carried a byte-identical
 * `IMPACT_STYLE` map — the same four colour pairs, plus a border, on a chip
 * sized `px-2 py-0.5 text-meta` while every other badge in the product is
 * `px-2.5 py-1 text-caption`. Two badge shapes and one duplicated table.
 *
 * The colours already existed as `Badge` tones, so the mapping is all that was
 * ever needed. It lives here beside `IMPACT_LABEL` because both answer the same
 * question — how to present an impact level — and splitting them across
 * components is how they drifted apart in the first place.
 */
export const IMPACT_TONE: Record<ImpactLevel, "negative" | "caution" | "neutral"> = {
  critical: "negative",
  high: "negative",
  medium: "caution",
  low: "neutral",
};

export interface RequirementCounts {
  met: number;
  partial: number;
  missing: number;
  total: number;
  /** Required-only counts — what a screener actually filters on. */
  requiredMet: number;
  requiredTotal: number;
}

export function countRequirements(rows: SkillMatchRow[]): RequirementCounts {
  const met = rows.filter((row) => row.match === "strong").length;
  const partial = rows.filter(
    (row) => row.match === "partial" || row.match === "weak" || row.match === "needs-evidence",
  ).length;
  const missing = rows.filter((row) => row.match === "missing").length;
  const required = rows.filter((row) => row.importance === "required");

  return {
    met,
    partial,
    missing,
    total: rows.length,
    requiredMet: required.filter((row) => row.match === "strong").length,
    requiredTotal: required.length,
  };
}

/* ----------------------------------------------------------------- Risks --- */

export interface Risk {
  id: string;
  rank: number;
  title: string;
  impact: ImpactLevel;
  /** The listing's own words, when a specific requirement drove this. */
  requirement: EvidenceRef | null;
  /** The candidate's closest existing line, when there is one. */
  current: EvidenceRef | null;
  /**
   * The match state, and whether the listing called the requirement mandatory.
   *
   * A card cannot label a finding from `current` alone: doing so printed
   * "Missing requirement" over a requirement filed under nice-to-have, and over
   * a reading that said the thing was sitting in the candidate's skills list.
   * These two are the engine's answer, so any label derived from them agrees
   * with the rest of the card by construction.
   */
  match: MatchStrength | null;
  required: boolean;
  /**
   * What the CV actually holds for this requirement, in the engine's words:
   * "Listed in your skills section, but not shown in any role".
   *
   * A card cannot derive this from `current` alone. The attention card tried —
   * it printed "Nothing in your CV addresses this requirement" whenever there
   * was no quotable line, directly above a reading that said the requirement
   * appeared in the candidate's skills list. Both sentences were rendered from
   * the same risk, and they contradicted each other.
   */
  evidence: string | null;
  /** What is actually wrong — stated, not hinted at. */
  problem: string;
  /**
   * How this may read to whoever screens the application. Always hedged, always
   * downstream of a specific requirement — never a claim about a real person.
   */
  mayReadAs: string | null;
  /** The concrete fix. */
  fix: string;
  /** Modelled points, or null when this risk has no modelled remedy. */
  delta: number | null;
  effortMinutes: number | null;
}

/**
 * Trim to the first sentence or two.
 *
 * The engine writes explanations that quote the listing line in full, which is
 * right for a detail view and wrong for a card: one risk rendered as a
 * six-hundred-word block that reprinted an entire legal paragraph, and no one
 * reads a diagnosis that looks like terms and conditions. The verbatim quote is
 * still shown, separately and deliberately, in its own excerpt panel.
 */
function condense(text: string, limit = 190): string {
  /*
   * Drop a leading restatement of the listing line.
   *
   * The engine opens these explanations by quoting the requirement, which made
   * sense when the quote appeared nowhere else. Here it is already rendered in
   * its own excerpt panel immediately above — so trimming to the first sentence
   * kept the duplicate and discarded the actual finding, leaving "The problem"
   * saying nothing the reader had not just read.
   */
  const clean = text
    .replace(/\s+/g, " ")
    .replace(/^the listing (?:states|says|asks for|requires)\s*[“"”][^“"”]*[“"”]\s*\.?\s*/i, "")
    .trim();
  if (clean.length <= limit) return clean;

  // Prefer a sentence boundary, but only if it lands somewhere useful.
  const cut = clean.slice(0, limit);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "));
  if (stop > limit * 0.45) return cut.slice(0, stop + 1);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > 0 ? space : limit)}…`;
}

/**
 * Impact is derived from the modelled point movement and whether the listing
 * called the requirement mandatory — not from a hand-assigned label.
 */
export function impactFor(delta: number, required: boolean): ImpactLevel {
  if (required && delta >= 6) return "critical";
  if (delta >= 6 || (required && delta >= 3)) return "high";
  if (delta >= 2.5) return "medium";
  return "low";
}

/**
 * How to refer to a requirement inside a sentence.
 *
 * `row.skill` is whatever the extractor pulled out of the listing. For a skill
 * that is a word — "Terraform". For a credential it is a whole clause:
 * "Master's Degree in Finance, Economics, Accounting or Financial engineering".
 *
 * `mayReadAs` is always rendered directly beneath the requirement it describes,
 * so dropping twelve words back into the middle of the sentence printed the
 * same phrase twice on one card — the exact redundancy the attention card was
 * restructured to remove, reappearing one slot lower.
 *
 * Short labels are named, because naming them is clearer. Long ones become a
 * pronoun, because at that length the name is already on screen and what the
 * sentence adds is the reading, not the noun.
 */
function refer(skill: string): { subject: string; object: string } {
  return skill.length <= 32
    ? { subject: skill, object: skill }
    : { subject: "This requirement", object: "this requirement" };
}

/**
 * Phrase a gap the way a reviewer scanning the CV might read it.
 *
 * Deliberately narrow. It only ever restates the mismatch already established
 * by `row.gap` and `row.assessment`, in the second person of someone reading
 * the document, and only for the three match states where a reviewer would
 * genuinely be left with a question. Anything stronger would be inventing a
 * person and putting words in their mouth.
 */
function mayReadAs(row: SkillMatchRow): string | null {
  const { subject, object } = refer(row.skill);
  if (row.involvement) return involvementReading(row.involvement, object);
  switch (row.match) {
    case "missing":
      return row.importance === "required"
        ? `The job asks for ${subject} and it appears nowhere in the CV, so whoever reads it has nothing to go on — the kind of gap that gets an application rejected before anyone reads the rest.`
        : `A reader looking for ${object} would not find it, though the listing treats it as preferred rather than essential.`;
    case "needs-evidence":
      return `${subject} appears in your skills list but in none of your roles, so it reads as something claimed rather than something done.`;
    case "weak":
      return `The closest line reads as adjacent work rather than ${object} itself, which leaves a reader to guess how much of it you have actually done.`;
    case "partial":
      return `There is one supporting line for ${object}, so it reads as real but not as a strength.`;
    default:
      return null;
  }
}

/**
 * Rank what could cost the application.
 *
 * Improvements are the primary source because each already carries a modelled
 * delta, a location and a quoted cause. Missing *required* requirements with no
 * corresponding improvement are appended, because "the listing demands this and
 * your CV is silent" is a risk whether or not the engine could model a fix for
 * it — and silently dropping it would be the most misleading omission possible.
 */
export function buildRisks(analysis: AnalysisResult, limit = 3): Risk[] {
  const risks: Risk[] = [];

  /*
   * Join each recommendation back to the requirement that caused it.
   *
   * Improvement titles are written as instructions — "Decide how to handle the
   * GCP gap" — so an equality test against `row.skill` never matched. That
   * silently cost two things: the reviewer-facing reading, which is derived
   * from the row and so came out empty on every risk, and deduplication, which
   * let GCP appear twice as separate entries. The longest match wins so that
   * "data modelling skills" is preferred over a shorter substring of itself.
   */
  const rowFor = (text: string) =>
    analysis.skillRows
      .filter((row) => text.toLowerCase().includes(row.skill.toLowerCase()))
      .sort((a, b) => b.skill.length - a.skill.length)[0] ?? null;

  for (const improvement of analysis.improvements) {
    const row = rowFor(improvement.title) ?? rowFor(improvement.why);
    const required = row?.importance === "required";

    risks.push({
      id: `imp-${improvement.rank}`,
      rank: 0,
      // Name the thing at risk; the instruction belongs in `fix`.
      title: row?.skill ?? improvement.title,
      impact: impactFor(improvement.delta, required),
      requirement: row?.requirement ?? improvement.evidence[0] ?? null,
      current: improvement.current,
      match: row?.match ?? null,
      required,
      evidence: row?.evidence ?? null,
      problem: condense(improvement.why, 260),
      mayReadAs: row ? mayReadAs(row) : null,
      fix: condense(improvement.action, 220),
      delta: improvement.delta,
      effortMinutes: improvement.effortMinutes,
    });
  }

  const covered = new Set(risks.map((risk) => risk.title.toLowerCase()));
  for (const row of analysis.skillRows) {
    if (row.match !== "missing" || row.importance !== "required") continue;
    if (covered.has(row.skill.toLowerCase())) continue;

    risks.push({
      id: `req-${row.canonical}`,
      rank: 0,
      title: row.skill,
      impact: row.pointsAvailable >= 4 ? "high" : "medium",
      requirement: row.requirement,
      current: null,
      match: row.match,
      required: true,
      evidence: row.evidence,
      problem:
        row.gap ??
        `${row.skill} is listed as a requirement and no evidence for it was found in your CV.`,
      mayReadAs: mayReadAs(row),
      fix:
        row.advice ??
        `If you have done this work, name it explicitly and say what it produced. If you have not, do not manufacture it — make your closest adjacent experience more prominent instead.`,
      delta: row.pointsAvailable || null,
      effortMinutes: null,
    });
  }

  const order: Record<ImpactLevel, number> = { critical: 0, high: 1, medium: 2, low: 3 };
  return risks
    .sort((a, b) => {
      if (a.impact !== b.impact) return order[a.impact] - order[b.impact];
      return (b.delta ?? 0) - (a.delta ?? 0);
    })
    .slice(0, limit)
    .map((risk, index) => ({ ...risk, rank: index + 1 }));
}

/* ------------------------------------------------------------ Advantages --- */

export interface Advantage {
  rank: number;
  title: string;
  /** Why this counts, in the candidate's own evidence. */
  detail: string;
  proof: EvidenceRef | null;
}

/**
 * What is actually working, drawn only from requirements the engine scored as
 * strong. An analysis with nothing strong returns nothing — a reassuring
 * sentence with no evidence under it would be exactly the generic output this
 * product exists to avoid.
 */
export function buildAdvantages(analysis: AnalysisResult, limit = 4): Advantage[] {
  return analysis.skillRows
    .filter((row) => row.match === "strong")
    .sort((a, b) => {
      if (a.importance !== b.importance) return a.importance === "required" ? -1 : 1;
      return b.strengthNow - a.strengthNow;
    })
    .slice(0, limit)
    .map((row, index) => ({
      rank: index + 1,
      title: row.skill,
      detail:
        row.importance === "required"
          ? `Required by the listing, and shown in one of your jobs rather than only listed.`
          : `Listed as preferred, and you can demonstrate it.`,
      proof: row.candidateEvidence[0] ?? null,
    }));
}

/* ------------------------------------------------------ First impression --- */

/**
 * One thing the document communicates on a fast read.
 *
 * Split into a short characterisation and the fact that produced it, because
 * those do different work. "Short of the stated experience bar" is what someone
 * takes away; "4 years, where the listing asks for 6+" is why, and is the part
 * that has to be checkable.
 *
 * The signal is never generated prose — every one is a fixed phrase selected by
 * a condition on data the engine already computed. There is no path here that
 * invents a characterisation.
 */
export interface ImpressionSignal {
  signal: string;
  detail: string;
  tone: "positive" | "concern";
}

export interface FirstImpression {
  /** Ordered as read: what lands first, then what is conspicuously absent. */
  signals: ImpressionSignal[];
  /** Questions the document leaves open. Hedged, and each tied to a real gap. */
  openQuestions: string[];
}

/**
 * What is legible on a fast read.
 *
 * Screening is quick, and the things visible in that first pass are not the
 * same as the things a full analysis surfaces: years, the headline skills, and
 * whatever is conspicuously absent. Everything here is a restatement of a
 * number the engine already computed or a requirement match it already made —
 * the section reframes existing findings from the reader's side of the desk, it
 * does not generate new ones.
 */
export function buildFirstImpression(analysis: AnalysisResult): FirstImpression {
  const signals: ImpressionSignal[] = [];
  const openQuestions: string[] = [];

  const years = analysis.cvSnapshot.totalYears;
  const min = analysis.job.minYears;

  if (min !== null && years >= min) {
    signals.push({
      signal: "Enough experience on paper",
      detail: `${years} years, against the ${min}+ the listing asks for.`,
      tone: "positive",
    });
  } else if (min !== null && years < min) {
    signals.push({
      signal: "Short of the stated experience bar",
      detail: `${years} years, where the listing asks for ${min}+ — a shortfall of about ${Math.max(1, Math.round((min - years) * 10) / 10)} years.`,
      tone: "concern",
    });
  }

  const strongRequired = analysis.skillRows.filter(
    (row) => row.match === "strong" && row.importance === "required",
  );
  for (const row of strongRequired.slice(0, 3)) {
    signals.push({
      signal: `${row.skill}, demonstrated in a role`,
      detail: "The job requires it, and a line in one of your jobs proves it — not just an entry in a skills list.",
      tone: "positive",
    });
  }

  const missingRequired = analysis.skillRows.filter(
    (row) => row.match === "missing" && row.importance === "required",
  );
  for (const row of missingRequired.slice(0, 3)) {
    signals.push({
      signal: `No evidence of ${row.skill}`,
      detail: "Required by the listing, and absent from the CV entirely — not in a role, a project, or the skills list.",
      tone: "concern",
    });
  }

  const claimedOnly = analysis.skillRows.filter((row) => row.match === "needs-evidence");
  if (claimedOnly.length) {
    signals.push({
      signal: "Skills claimed but not shown",
      detail: `${claimedOnly.length} skill${claimedOnly.length === 1 ? " sits" : "s sit"} in your skills list without appearing in any role.`,
      tone: "concern",
    });
  }

  const evidence = analysis.dimensions.find((dimension) => dimension.key === "evidence");
  if (evidence && evidence.score < 55) {
    signals.push({
      signal: "Duties rather than results",
      detail: "Your bullets describe responsibilities more often than outcomes.",
      tone: "concern",
    });
  }

  /*
   * The open questions are the hedged part. Each one restates a specific
   * partial or weak match as the question that match would leave a reader
   * holding — no claim about what any real person concludes.
   */
  for (const row of analysis.skillRows) {
    if (openQuestions.length >= 3) break;
    if (row.match === "weak" || row.match === "needs-evidence") {
      openQuestions.push(
        `How much hands-on ${row.skill} is there? The listing asks for it and the CV's closest line is adjacent to it.`,
      );
    } else if (row.match === "partial" && row.importance === "required") {
      openQuestions.push(
        `Is the ${row.skill} experience deep or incidental? There is one supporting line rather than a pattern.`,
      );
    }
  }

  return { signals, openQuestions };
}

/* ------------------------------------------------------------ Quick wins --- */

/**
 * The subset worth doing before sending the application: real modelled effect,
 * and short enough that someone actually will.
 */
export function buildQuickWins(analysis: AnalysisResult, minutes = 15): Improvement[] {
  return analysis.improvements
    .filter((improvement) => improvement.effortMinutes <= minutes && improvement.delta > 0)
    .sort((a, b) => b.delta / Math.max(1, b.effortMinutes) - a.delta / Math.max(1, a.effortMinutes))
    .slice(0, 3);
}

/* -------------------------------------------------------------- Assembly --- */

export interface Diagnostic {
  counts: RequirementCounts;
  risks: Risk[];
  advantages: Advantage[];
  firstImpression: FirstImpression;
  quickWins: Improvement[];
  /** Total modelled points available across every recommendation. */
  pointsAvailable: number;
  /** The single most consequential finding, for the verdict line. */
  headlineRisk: Risk | null;
  headlineAdvantage: Advantage | null;
}

export function buildDiagnostic(analysis: AnalysisResult): Diagnostic {
  const risks = buildRisks(analysis);
  const advantages = buildAdvantages(analysis);

  return {
    counts: countRequirements(analysis.skillRows),
    risks,
    advantages,
    firstImpression: buildFirstImpression(analysis),
    quickWins: buildQuickWins(analysis),
    pointsAvailable: Math.round(
      analysis.improvements.reduce((total, improvement) => total + improvement.delta, 0),
    ),
    headlineRisk: risks[0] ?? null,
    headlineAdvantage: advantages[0] ?? null,
  };
}
