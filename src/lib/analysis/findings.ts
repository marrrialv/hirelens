import { countOf } from "@/lib/utils";
import { isCredential } from "@/lib/scoring/weights";
import { involvementReading } from "@/lib/analysis/involvement";
import type {
  AnalysisResult,
  EvidenceRef,
  MatchStrength,
  SkillMatchRow,
} from "@/lib/types";

/**
 * One ranked list of findings, replacing three views of the same data.
 *
 * ## The problem this solves
 *
 * The analysis page rendered `skillRows` three separate times. "Why this score"
 * grouped them by match state; "What could cost you" ranked the worst of them;
 * "Change these first" listed the improvements derived from them. Three
 * sections, three visual languages, one dataset — so a reader met the same
 * requirement three times and read the same forty-word listing quote three
 * times before reaching the end of the page.
 *
 * That is not a styling problem and restyling it never fixed it.
 *
 * ## The model
 *
 * A **finding** is one thing that is costing the application, and it carries
 * everything a person needs to decide about it:
 *
 *   what is wrong   →  `headline`, `state`
 *   the evidence    →  `listing`, `cv`, `cvSummary`
 *   what it costs   →  `points`
 *   what to do      →  `fix`, `minutes`
 *   how it reads    →  `reading`
 *
 * Five of the seven questions the page has to answer are properties of this one
 * object. So the page ranks findings twice — once by what is hurting most, once
 * by what is cheapest to fix — and every requirement is read exactly once.
 *
 * ## Nothing here is generated
 *
 * Every field traces to a value the scoring engine computed or a line someone
 * actually wrote. `listing` and `cv` are verbatim quotes with locators.
 * `points` is the model's own `delta` or `pointsAvailable`, never an estimate
 * invented here. Where a field has no honest value it is `null` and the UI
 * omits the row rather than filling it.
 */

export type FindingState = "missing" | "weak" | "claimed" | "partial";

export interface Finding {
  id: string;
  /** The requirement, in the listing's words where possible. */
  title: string;
  /** Required by the listing, or merely preferred. */
  required: boolean;
  state: FindingState;
  /** Whose work the CV line describes, when it is not the candidate's own finished work. */
  involvement?: SkillMatchRow["involvement"];
  /** Modelled points recoverable. Zero where the model has no remedy. */
  points: number;
  /**
   * Modelled points this finding is costing the score right now.
   *
   * Distinct from `points`, and the distinction is the honest part. A
   * requirement you do not meet has `points: 0` — no rewrite creates experience
   * — but it is not free, and reporting only the recoverable figure told
   * readers their most obvious gaps were worth nothing. `cost` is what it takes
   * off the score; `points` is what writing can win back.
   */
  cost: number;
  /** Minutes of work, when the model estimates it. */
  minutes: number | null;
  /** The listing's own words. */
  listing: EvidenceRef | null;
  /** The candidate's closest line, when there is one to quote. */
  cv: EvidenceRef | null;
  /** What the CV holds, in the engine's words, when there is no quote. */
  cvSummary: string | null;
  /** How this may read to whoever screens it. Hedged, never a claim. */
  reading: string | null;
  /** The concrete fix. */
  fix: string;

  /*
   * ===================================================================
   * FOUR THINGS THE ENGINE ALREADY KNEW AND NEVER SAID
   * ===================================================================
   *
   * All four are populated on every `SkillMatchRow` by the scorer, and none of
   * them reached a screen: `assessment` and `gap` were rendered nowhere at all,
   * and `strengthNow` was read once, to sort a list. The card below them was
   * showing a hedged "how this reads" paragraph while the engine's own plain
   * verdict and the specific absence sat unused one field away.
   */

  /** The engine's plain verdict — "Partial match", "No evidence found". */
  assessment: string;
  /** What is specifically absent, when something is. */
  gap: string | null;
  /**
   * Strength on this requirement now, and after the fix, on 0–10.
   *
   * `strengthPotential` is only raised above `strengthNow` where the gain is
   * truthful — a rewrite that surfaces experience you already have moves it, a
   * requirement you simply do not meet does not. So the two being equal is
   * meaningful and the interface must not draw a gain that is not there.
   */
  strengthNow: number;
  strengthPotential: number;
}

const STATE_OF: Partial<Record<MatchStrength, FindingState>> = {
  missing: "missing",
  weak: "weak",
  "needs-evidence": "claimed",
  partial: "partial",
};

/** Ordered worst-first, for tie-breaking within an equal point value. */
const STATE_RANK: Record<FindingState, number> = {
  missing: 0,
  weak: 1,
  claimed: 2,
  partial: 3,
};

export const STATE_LABEL: Record<FindingState, string> = {
  missing: "Not in your CV",
  weak: "Adjacent experience only",
  claimed: "Listed, not shown",
  /* The same state as `MATCH_LABEL.partial`, so it gets the same words:
     two names for one thing is how a reader ends up thinking they are two
     things. "Evidenced" is also a verb this product does not use — see the
     plain-language rule. */
  partial: "Mentioned once",
};

/**
 * A short subject for a sentence about this requirement.
 *
 * `row.skill` is whatever the extractor pulled out. For a skill that is a word;
 * for a credential it is a whole clause — "Master's Degree in Finance,
 * Economics, Accounting or Financial engineering". Dropping twelve words into
 * the middle of a sentence rendered directly beneath the same twelve words is
 * the redundancy this whole module exists to remove.
 */
function refer(skill: string): { subject: string; object: string } {
  return skill.length <= 32
    ? { subject: skill, object: skill }
    : { subject: "This requirement", object: "this requirement" };
}

/**
 * How a gap is likely to read to a screener.
 *
 * Deliberately narrow: it restates a mismatch the engine already established,
 * in the second person of someone reading the document. Anything stronger would
 * be inventing a person and putting words in their mouth — this product has no
 * access to real screeners and must not imply otherwise.
 */
function readingFor(state: FindingState, row: SkillMatchRow): string | null {
  const { subject, object } = refer(row.skill);
  if (row.involvement) return involvementReading(row.involvement, object);
  switch (state) {
    case "missing":
      return row.importance === "required"
        ? `The job asks for ${subject} and it appears nowhere in your CV, so whoever reads it has nothing to go on. This is the kind of gap that gets an application rejected before anyone reads the rest.`
        : `A reader looking for ${object} would not find it, though the listing treats it as preferred rather than essential.`;
    case "claimed":
      return `${subject} appears in your skills list but in none of your roles, so it reads as something claimed rather than something done.`;
    case "weak":
      return `The closest line reads as adjacent work rather than ${object} itself, which leaves a reader to guess how much you have actually done.`;
    case "partial":
      return `There is one supporting line for ${object}, so it reads as real but not as a strength.`;
  }
}

/**
 * Is this requirement about background rather than capability?
 *
 * Years of experience, an industry, a sector, a domain. These are facts about a
 * career rather than skills demonstrated in it, and every "rewrite the bullet"
 * remedy is nonsense when applied to one.
 */
const BACKGROUND =
  /\b(\d+\s*(?:\+|to|-|–)?\s*\d*\s*years?|industry|industries|sector|domain|background|experience in|environment)\b/i;

function isBackground(requirement: string): boolean {
  return BACKGROUND.test(requirement);
}

/** Trim engine prose to a single readable sentence or two. */
function condense(text: string, limit = 180): string {
  const clean = text
    .replace(/\s+/g, " ")
    .replace(/^the listing (?:states|says|asks for|requires)\s*[“"”][^“"”]*[“"”]\s*\.?\s*/i, "")
    .trim();
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "));
  if (stop > limit * 0.45) return cut.slice(0, stop + 1);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > 0 ? space : limit)}…`;
}


/**
 * Build every finding, then rank them.
 *
 * Requirement rows are the spine because each one is a real thing the listing
 * asked for. Improvements are joined onto them where the engine produced one,
 * because that is where `delta` and `effortMinutes` live — the two numbers that
 * make a finding actionable rather than merely true.
 *
 * The join is by identity. `Improvement.requirement` carries the `canonical` of
 * the row the engine built that recommendation from, so pairing them is a map
 * lookup rather than a guess about what the prose is referring to.
 */
export function buildFindings(analysis: AnalysisResult): Finding[] {
  /*
   * Each improvement attaches to exactly one requirement, by identity.
   *
   * This was a text search, and it was wrong in a way that reached every user.
   * It matched an improvement to a row by looking for the row's skill name
   * inside the improvement's own `title + why`, then picked the *longest*
   * match. But `why` quotes the listing's whole sentence and enumerates every
   * affected skill — "The listing states 'Solid grounding in PostgreSQL and
   * data modelling'. PostgreSQL, gRPC and Terraform appear in your skills
   * section only" — so the haystack is full of names belonging to other
   * requirements, and the longest one wins regardless of what the advice is
   * actually about.
   *
   * On an ordinary backend listing that produced:
   *
   *   "Move PostgreSQL out of your skills list"   -> filed under  data modelling
   *   "Decide how to handle the data modelling gap" -> filed under  NATS or comparable…
   *
   * Both wrong, and both rendered under a heading naming a different
   * requirement — so a reader following the plan edits the wrong line of their
   * CV. That is the product's core promise failing silently.
   *
   * The engine always knew which row it was describing; it just wasn't saying.
   * Now it does, and the pairing is a lookup. Rows with no improvement fall
   * back to their own `pointsAvailable` and `advice`, which are computed per
   * row and were always correct.
   *
   * `takenRows` still guards one-to-one: two seeds can name the same row when a
   * requirement is both unproven and partial, and the larger delta should win.
   */
  const claimed = new Map<string, (typeof analysis.improvements)[number]>();
  const takenRows = new Set<string>();
  const rowsByCanonical = new Map(analysis.skillRows.map((row) => [row.canonical, row]));

  for (const improvement of [...analysis.improvements].sort((a, b) => b.delta - a.delta)) {
    const canonical = improvement.requirement;
    if (!canonical) continue;
    if (takenRows.has(canonical)) continue;
    if (!rowsByCanonical.has(canonical)) continue;
    claimed.set(canonical, improvement);
    takenRows.add(canonical);
  }

  const findings: Finding[] = [];

  for (const row of analysis.skillRows) {
    const state = STATE_OF[row.match];
    if (!state) continue; // `strong` is not a finding — it is working.

    const improvement = claimed.get(row.canonical) ?? null;
    const direct = row.candidateEvidence[0] ?? null;
    const adjacent = row.relatedEvidence[0] ?? null;

    /*
     * A credential's fix is different in kind, not in wording.
     *
     * Every skill-shaped remedy assumes the requirement is something you did —
     * move it into a role bullet, add a second example, name the transferable
     * work. None of that applies to a degree, and running one through those
     * templates produced "If you have used Master's Degree in Finance at all —
     * a migration, an on-call rotation — name it with specifics."
     */
    /*
     * Three kinds of requirement, three kinds of advice.
     *
     * The engine writes one shape of remedy — move it into a role bullet, name
     * the scale, add a second example — and it assumes the requirement is a
     * tool you used. Two kinds of requirement break that assumption, and both
     * appear on real listings:
     *
     *   a credential  you hold it or you do not
     *   a domain or   you worked in it or you did not; there is no
     *   a duration    bullet to rewrite
     *
     * Left alone, a years-of-experience requirement produced "If you have used
     * financial services industry at all — a migration, an on-call rotation, a
     * side project — name it with specifics", which is not advice, it is a
     * template misfiring in public.
     */
    // Unfinished or expired: the engine's own advice says so; the generic
    // "if you hold this" would not.
    const unfinished = row.involvement === "in-progress" || row.involvement === "lapsed";
    const fix = isCredential(row.skill) && !(unfinished && row.advice)
      ? row.importance === "required"
        ? "If you hold this, put it in your education section with the institution and year — a screener looks for it explicitly and will not infer it. If you do not, it cannot be written around: say so plainly and lead with the requirements you do meet."
        : "Listed as preferred rather than required. If you hold it, make it visible in your education section; if not, it is not worth delaying this application over."
      : isBackground(row.skill)
        ? "This is about where you have worked rather than what you can do, so there is no line to rewrite. If any of your experience touches it, make that explicit in the role title or the first bullet where a reader will see it. If none does, lead with the requirements you do meet and let this one go unclaimed."
        : condense(improvement?.action ?? row.advice ?? "", 220) ||
          "Name the closest thing you have actually done, and be specific about what it produced.";

    findings.push({
      id: row.canonical,
      /*
       * The title is the requirement, not the listing sentence.
       *
       * It was the sentence, picked out of the quote by matching the skill
       * name — and on a real listing that produced four rows all titled
       * "Strong understanding of risk management techniques, including
       * Value-at-Risk, stress testing and liquidity modeling", because
       * risk management, Value-at-Risk, stress testing and liquidity modeling
       * are four separately extracted requirements living in one sentence.
       *
       * A ranked list needs short, distinct labels — "Value-at-Risk" is
       * scannable in a way that a ninety-character clause repeated four times
       * is not. The full sentence is still shown verbatim, one tap down, under
       * "The listing asks for", which is where a quotation belongs.
       */
      title: row.skill,
      required: row.importance === "required",
      state,
      ...(row.involvement ? { involvement: row.involvement } : {}),
      // Tenths survive to the finding; display rounds (see `formatPoints`).
      points: improvement?.delta ?? row.pointsAvailable ?? 0,
      cost: row.pointsLost ?? 0,
      minutes: improvement?.effortMinutes ?? row.effortMinutes ?? null,
      listing: row.requirement,
      cv: direct ?? adjacent,
      cvSummary: direct || adjacent ? null : row.evidence,
      reading: readingFor(state, row),
      fix,
      assessment: row.assessment,
      gap: row.gap,
      strengthNow: row.strengthNow,
      strengthPotential: row.strengthPotential,
    });
  }

  return findings;
}

/**
 * What is hurting most.
 *
 * Required before preferred — a screener filters on required and never sees the
 * rest — then by points, then by how absent the thing is. A missing requirement
 * and a partial one worth the same points are not equally urgent.
 */
export function byImpact(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    if (a.required !== b.required) return a.required ? -1 : 1;
    if (b.points !== a.points) return b.points - a.points;
    return STATE_RANK[a.state] - STATE_RANK[b.state];
  });
}

/**
 * What is cheapest to fix.
 *
 * Points per minute, which is a genuinely different order from `byImpact` — the
 * most damaging finding is often a credential nothing can be done about, while
 * a ten-minute rewrite three rows down is worth four points tonight.
 *
 * Findings with no effort estimate are ranked as if they take half an hour, so
 * they neither jump the queue nor disappear from it. Findings worth nothing are
 * dropped: this list is a plan, and a plan should not contain steps with no
 * modelled effect.
 */
export function byEffort(findings: Finding[]): Finding[] {
  const rate = (f: Finding) => f.points / Math.max(1, f.minutes ?? 30);
  return [...findings].filter((f) => f.points > 0).sort((a, b) => rate(b) - rate(a));
}

export interface FindingsSummary {
  total: number;
  required: number;
  /** Requirements the CV addresses at any strength — the counterweight to the list. */
  evidenced: number;
  /** Requirements the CV says nothing about at all. */
  unevidenced: number;
  /** Named in a skills list, with no role behind them. */
  claimed: number;
  /** Every requirement the listing states. */
  requirements: number;
  /** Total modelled points across all findings with a remedy. */
  recoverable: number;
  /** The score this application would model at if every finding were fixed. */
  ceiling: number;
}

export function summarise(analysis: AnalysisResult, findings: Finding[]): FindingsSummary {
  /*
   * The ceiling is summed from the findings themselves, not from the
   * improvements list.
   *
   * Those were two different totals — the plan added up finding points while
   * the ceiling added up improvement deltas — and once a finding could carry
   * points from either source they stopped agreeing. A page that shows "+24
   * points" beside "ceiling +8" has told the reader it cannot count.
   *
   * One source, so the plan can never exceed the ceiling it is drawn against.
   */
  const recoverable = Math.round(
    findings.reduce((total, finding) => total + finding.points, 0),
  );
  return {
    total: findings.length,
    required: findings.filter((f) => f.required).length,
    /*
     * Anything the CV actually says something about — not only perfect matches.
     *
     * This counted `match === "strong"` alone, and the result page renders it as
     * "Requirements matched 1/12" with "11 fall short of what the listing asks
     * for" underneath. Walked through as a new user with a real CV, that CV had
     * Python evidenced strongly in a role, PostgreSQL evidenced partially,
     * and Docker and REST APIs named in the skills list — four requirements the
     * CV genuinely addresses, reported as one, on the most prominent number
     * of the page.
     *
     * "Falls short" is not what a reader understands by a partial match, and it
     * is certainly not what they understand by a skill they listed. The
     * headline now counts evidence of any strength; `unevidenced` and `claimed`
     * below carry the distinction the old single number was flattening.
     */
    evidenced: analysis.skillRows.filter((row) => row.match !== "missing").length,
    /** Requirements the CV says nothing about at all. */
    unevidenced: analysis.skillRows.filter((row) => row.match === "missing").length,
    /** Named in a skills list, with no role behind them. */
    claimed: analysis.skillRows.filter((row) => row.match === "needs-evidence").length,
    requirements: analysis.skillRows.length,
    recoverable,
    ceiling: Math.min(100, analysis.score + recoverable),
  };
}

/**
 * One sentence naming the single thing most responsible for the score.
 *
 * This is the difference between a score and an answer. "Possible stretch" is a
 * label; "the listing names six requirements your CV does not evidence, and the
 * heaviest of them is Value-at-Risk" is a reason someone can act on.
 *
 * It is assembled from counts and the top finding — never generated prose — so
 * it cannot say anything the data does not support. Where there is nothing to
 * report it says that plainly rather than reaching for encouragement.
 */
export function headlineFor(
  findings: Finding[],
  summary: FindingsSummary,
): string {
  if (!findings.length) {
    return `Your CV covers all ${summary.requirements} things this job asks for.`;
  }

  const top = findings[0];
  const missingRequired = findings.filter(
    (f) => f.required && f.state === "missing",
  ).length;

  const cause =
    missingRequired > 0
      ? `${missingRequired} of the requirements this listing calls required ${
          missingRequired === 1 ? "is" : "are"
        } not shown anywhere in your CV`
      : `${summary.total} requirements fall short of what the listing asks for`;

  /*
   * The heaviest finding is named only when it carries points. Naming a
   * requirement worth nothing recoverable would point the reader at the one
   * thing on the page they cannot act on, which is the opposite of useful.
   */
  const lead =
    top.points > 0
      ? // "worth 1 points if addressed" is the first sentence a new user reads.
        `The heaviest is ${top.title}, worth ${countOf(top.points, "point")} if addressed.`
      : `The heaviest is ${top.title}.`;

  return `${cause[0].toUpperCase()}${cause.slice(1)}. ${lead}`;
}

/* ------------------------------------------------------------- Signals --- */

export interface AnalysisSignals {
  /** Requirements the CV evidences in a role, with names. */
  demonstrated: { count: number; items: string[] };
  /** Requirements the CV claims but never demonstrates, with names. */
  claimedOnly: { count: number; items: string[] };
  /** Requirements with nothing at all behind them. */
  absent: { count: number; items: string[] };
  /** Strongest and weakest scored dimensions. */
  strongest: { label: string; score: number } | null;
  weakest: { label: string; score: number } | null;
  /** Years the CV shows against the years the listing asks for. */
  years: { has: number; wants: number | null };
  /** Company claims by what they rest on. Null when there is no intel. */
  basis: { observed: number; inferred: number } | null;
  /** Themes the listing returns to, by how many requirements share a dimension. */
  emphasis: { label: string; count: number }[];
  /** Total minutes across every finding that has a modelled remedy. */
  minutesToCeiling: number;
  /** Interview questions generated from these gaps. */
  interviewQuestions: number;
}

/**
 * Everything else the analysis already knows, gathered for the panels.
 *
 * None of this is new computation and none of it is inference — it is counting
 * over values the engine produced. The point of gathering it here is that the
 * page then has one source for "what do we know", rather than six components
 * each deriving their own numbers and drifting apart.
 *
 * `basis` is the honest stand-in for confidence. The engine computes no
 * confidence score and attaching a percentage to a finding would be inventing a
 * measurement; what it genuinely knows is whether a company claim came from a
 * source it can quote or was reasoned from the listing, and that distinction is
 * checkable in a way a number would not be.
 */
export function deriveSignals(
  analysis: AnalysisResult,
  findings: Finding[],
): AnalysisSignals {
  const named = (predicate: (row: SkillMatchRow) => boolean) => {
    const rows = analysis.skillRows.filter(predicate);
    return { count: rows.length, items: rows.map((row) => row.skill) };
  };

  const ranked = [...analysis.dimensions].sort((a, b) => b.score - a.score);

  /*
   * What the listing weighs most.
   *
   * The engine already derives a weight per dimension from the listing itself —
   * a role that names nine technical requirements and one credential produces a
   * different weighting from one that does the reverse. Reading those weights
   * back out is the honest way to say "this is what they care about", because
   * it is the same number the score was computed with rather than a second
   * opinion about the same text.
   */
  const emphasis = analysis.dimensions
    .map((dimension) => ({
      label: dimension.label,
      count: Math.round((dimension.weight ?? 0) * 100),
    }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  return {
    demonstrated: named((row) => row.match === "strong"),
    claimedOnly: named((row) => row.match === "needs-evidence"),
    absent: named((row) => row.match === "missing"),
    strongest: ranked[0] ? { label: ranked[0].label, score: ranked[0].score } : null,
    weakest: ranked[ranked.length - 1]
      ? {
          label: ranked[ranked.length - 1].label,
          score: ranked[ranked.length - 1].score,
        }
      : null,
    years: { has: analysis.cvSnapshot.totalYears, wants: analysis.job.minYears },
    basis: analysis.company
      ? {
          observed: [
            ...analysis.company.values,
            ...analysis.company.hiringSignals,
            ...analysis.company.interviewSignals,
          ].filter((claim) => claim.basis === "observed").length,
          inferred: [
            ...analysis.company.values,
            ...analysis.company.hiringSignals,
            ...analysis.company.interviewSignals,
          ].filter((claim) => claim.basis === "inferred").length,
        }
      : null,
    emphasis,
    minutesToCeiling: findings
      .filter((finding) => finding.points > 0)
      .reduce((total, finding) => total + (finding.minutes ?? 30), 0),
    interviewQuestions: analysis.interview.questions.length,
  };
}
