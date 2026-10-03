import { buildFindings, summarise, type Finding } from "@/lib/analysis/findings";
import { formatPoints } from "@/lib/utils";
import type { AnalysisResult, SkillMatchRow } from "@/lib/types";

/**
 * One requirement, one place.
 *
 * ## The problem this exists to solve
 *
 * Measured on the running analysis page, **AWS appeared in five separate
 * sections**: the verdict strip, the twenty-two-chip requirement map, the
 * claimed-versus-shown panel, its own finding card, and the fix list.
 * Distributed systems appeared in four. Kubernetes, Kafka and the degree
 * requirement in three each.
 *
 * A reader scrolling that page cannot tell whether they have one problem or
 * five, and the repetition is not a rendering accident — each section was built
 * to answer a different question and each one reached for the same underlying
 * rows to answer it. The fix is not to delete sections. It is to decide, once,
 * which bucket every requirement belongs in, and then let each section render
 * *its own bucket only*.
 *
 * ## The three buckets, and why the split is the product
 *
 * The engine already distinguishes two quantities that look similar and are
 * not:
 *
 *   `cost`    what this requirement is taking off the score right now
 *   `points`  what **rewriting the CV** could win back
 *
 * A requirement you have done but described badly has both. A requirement you
 * have genuinely never done has a cost and **zero points** — no sentence
 * creates experience. That distinction is the single most useful thing this
 * product knows, and the old page buried it: both kinds sat in one ranked list
 * under one heading, so a candidate was invited to "fix" a degree they do not
 * have.
 *
 *   `rewrites`   cost > 0 and points > 0 — an editing problem
 *   `gaps`       cost > 0 and points = 0 — a targeting problem
 *   `strengths`  already evidenced inside a dated role
 *
 * Nothing appears in two buckets, and every section downstream renders exactly
 * one of them.
 */

export type Track = "rewrite" | "gap";

export interface TriagedFinding extends Finding {
  track: Track;
  /**
   * Points per minute of work. The ranking for the fix list, and the reason it
   * is not the same order as "what is costing you most" — the most damaging
   * finding is often the one you can do least about.
   */
  leverage: number;
  /**
   * The other requirements the engine derived from the *same listing line*.
   *
   * ## Why this field has to exist
   *
   * The parser decomposes a requirement sentence into the individual things it
   * names, which is right for scoring and wrong for reading. Measured on the
   * example analysis, twelve "gaps" came from **seven** listing lines, and two
   * lines produced seven of them:
   *
   *   "Strong system design skills, particularly around consistency,
   *    idempotency and failure handling"
   *      → System design · consistency · idempotency · failure handling
   *
   *   "Experience with relational databases such as PostgreSQL, including
   *    schema design and query performance"
   *      → relational databases · schema design · query performance
   *
   * Rendered as separate findings that is four failures where the listing
   * stated one, and it inflates the headline: the "22 points of experience you
   * do not have" that this page was about to open with is mostly one sentence
   * about system design counted four times.
   *
   * So the *listing line* is the finding, and the derived terms become its
   * parts. Nothing is hidden and no score changes — the cost shown is the sum
   * of the members, which is what the engine actually deducted — but the reader
   * is told the truth about how many distinct things the listing asked for.
   */
  alsoCovers: string[];
}

export interface Strength {
  name: string;
  /** The candidate's own line. Verbatim; never paraphrased. */
  quote: string;
  locator: string;
  required: boolean;
}

export type VerdictKind = "rewrite" | "gap" | "clean";

export interface Triage {
  /** Editing problems, ranked by points per minute. */
  rewrites: TriagedFinding[];
  /** Experience the listing asks for and the CV does not have, worst first. */
  gaps: TriagedFinding[];
  /** Requirements answered by a line inside a dated role. */
  strengths: Strength[];

  score: number;
  ceiling: number;
  /** Points a rewrite can win back, in total. */
  recoverable: number;
  /** Points sitting in experience no rewrite creates. */
  lockedIn: number;
  /** Minutes across every rewrite. */
  minutes: number;

  /**
   * What this analysis actually says, in one sentence plus one explanation.
   *
   * This is the answer to the brief's hardest requirement: when the recoverable
   * number is small, say *why* and still be useful. A product that reports
   * "+2 points available" and stops has told a candidate their application is
   * unimprovable, which is both demoralising and usually false — the points are
   * simply somewhere editing cannot reach.
   */
  verdict: { kind: VerdictKind; headline: string; detail: string };
}

/** Present a finding only if it can quote the listing — otherwise it is an assertion. */
function quotable(finding: Finding): boolean {
  return Boolean(finding.listing?.quote?.trim());
}

/**
 * One listing line, one finding.
 *
 * Members are merged into whichever of them carries the most weight, and the
 * rest become `alsoCovers`. The arithmetic is deliberately additive for cost
 * and points — those are what the engine deducted and what it says a rewrite
 * recovers, and summing them is the only presentation that still adds up to the
 * score — while **minutes take the maximum, not the sum**: the work is editing
 * one sentence to answer one listing line, and charging the candidate four
 * fifteen-minute slots for a single edit would be inventing effort.
 */
function groupByListingLine(findings: Finding[], track: Track): TriagedFinding[] {
  const groups = new Map<string, Finding[]>();
  for (const finding of findings) {
    const key = finding.listing!.quote.trim();
    groups.set(key, [...(groups.get(key) ?? []), finding]);
  }

  return [...groups.values()].map((members) => {
    /*
     * The head of the group is the sentence's *subject*, not its heaviest part.
     *
     * Ranking by cost alone picked arbitrarily among equals and produced
     * findings titled "consistency" and "query performance" — the trailing
     * clauses of "Strong system design skills, particularly around consistency,
     * idempotency and failure handling" and "Experience with relational
     * databases such as PostgreSQL, including schema design and query
     * performance". Naming a requirement after its subordinate clause is a
     * worse error than not grouping at all: it is confidently wrong about what
     * the listing asked for.
     *
     * English puts the subject first, so the member that appears earliest in
     * the quoted line is the one the sentence is about. That picks "System
     * design" and "relational databases" — and it needs no vocabulary, so it
     * holds for industries this product has never seen.
     */
    const line = members[0].listing!.quote.toLowerCase();
    const positionIn = (title: string) => {
      const at = line.indexOf(title.toLowerCase());
      return at === -1 ? Number.MAX_SAFE_INTEGER : at;
    };

    const ranked = [...members].sort(
      (a, b) =>
        positionIn(a.title) - positionIn(b.title) ||
        b.cost - a.cost ||
        b.points - a.points,
    );
    const head = ranked[0];
    const cost = members.reduce((total, f) => total + f.cost, 0);
    const points = members.reduce((total, f) => total + f.points, 0);
    const minutes = members.reduce<number | null>((longest, f) => {
      if (f.minutes === null) return longest;
      return longest === null ? f.minutes : Math.max(longest, f.minutes);
    }, null);

    return {
      ...head,
      cost,
      points,
      minutes,
      track,
      leverage: points / Math.max(1, minutes ?? 30),
      alsoCovers: ranked.slice(1).map((f) => f.title),
      // Required if any member of the line is required — the listing asked for
      // the line, not for the fragments.
      required: members.some((f) => f.required),
    };
  });
}

function toStrength(row: SkillMatchRow): Strength | null {
  const evidence = row.candidateEvidence[0];
  if (!evidence?.quote?.trim()) return null;
  return {
    name: row.skill,
    quote: evidence.quote,
    locator: evidence.locator,
    required: row.importance === "required",
  };
}

/**
 * The sentence the page opens with.
 *
 * Three shapes, chosen by where the damage actually sits, because the useful
 * advice is different in each case and a single template cannot carry all three.
 */
function buildVerdict(
  rewrites: TriagedFinding[],
  gaps: TriagedFinding[],
  recoverable: number,
  lockedIn: number,
): Triage["verdict"] {
  if (!rewrites.length && !gaps.length) {
    return {
      kind: "clean",
      headline: "Your CV covers everything this job asks for.",
      detail:
        "There is nothing missing. What is left is how strongly each part reads, and the breakdown below shows exactly where your points went.",
    };
  }

  /*
   * The case the old page handled worst: the cost is real, and almost none of
   * it is reachable by writing. Saying "+1 point available" here is technically
   * true and completely useless; the honest reading is that this is the wrong
   * listing to spend an evening editing for.
   */
  // `recoverable > 0`: with nothing to win back the sentence read "Rewriting
  // wins back 0 points", which is the case the last branch below is for.
  if (gaps.length && recoverable > 0 && recoverable <= 2 && lockedIn > recoverable) {
    const worst = gaps[0];
    return {
      kind: "gap",
      headline: `Editing your CV will only gain you ${recoverable === 1 ? "1 point" : `${recoverable} points`} here.`,
      detail: `${lockedIn} of the points you are missing are things your CV does not show at all. The biggest is ${worst.title}. No rewrite fixes that. So the question is which jobs to go for, not how to edit this one. Either you have done these things and left them off your CV, or this job is too big a jump and a closer one deserves your evening.`,
    };
  }

  if (rewrites.length) {
    const best = rewrites[0];
    const effort = best.minutes ? `about ${best.minutes} minutes` : "a short edit";
    return {
      kind: "rewrite",
      headline: `You can gain ${recoverable === 1 ? "1 point" : `${recoverable} points`} just by rewording your CV.`,
      detail: `You have already done these things. Your CV just describes them in a way that will not get you credit. The biggest one is ${best.title}, worth ${Math.round(best.points) === 1 ? "1 point" : `${formatPoints(best.points)} points`} for ${effort} of work.`,
    };
  }

  const worst = gaps[0];
  return {
    kind: "gap",
    headline: "Rewording your CV will not help here.",
    detail: `Every point you are losing is experience your CV does not show, starting with ${worst.title}. Worth knowing before you spend an evening on the wording.`,
  };
}

export function triage(analysis: AnalysisResult): Triage {
  const findings = buildFindings(analysis).filter(quotable);
  const summary = summarise(analysis, buildFindings(analysis));

  const rewrites: TriagedFinding[] = groupByListingLine(
    findings.filter((f) => f.points > 0),
    "rewrite",
  ).sort((a, b) => b.leverage - a.leverage || b.points - a.points);

  const gaps: TriagedFinding[] = groupByListingLine(
    findings.filter((f) => f.points === 0 && f.cost > 0),
    "gap",
  )
    /*
     * Required before preferred, then by damage. A required requirement you do
     * not meet is a different kind of problem from a preferred one, and no
     * amount of cost on a "nice to have" outranks it.
     */
    .sort((a, b) => {
      if (a.required !== b.required) return a.required ? -1 : 1;
      return b.cost - a.cost;
    });

  const strengths = analysis.skillRows
    .filter((row) => row.match === "strong")
    .sort((a, b) => {
      if (a.importance !== b.importance) return a.importance === "required" ? -1 : 1;
      return b.strengthNow - a.strengthNow;
    })
    .map(toStrength)
    .filter((s): s is Strength => s !== null);

  // Whole points at the headline: the findings carry tenths, the sentence does not.
  const recoverable = Math.round(rewrites.reduce((total, f) => total + f.points, 0));
  const lockedIn = Math.round(gaps.reduce((total, f) => total + f.cost, 0));
  const minutes = rewrites.reduce((total, f) => total + (f.minutes ?? 30), 0);

  return {
    rewrites,
    gaps,
    strengths,
    score: analysis.score,
    ceiling: summary.ceiling,
    recoverable,
    lockedIn,
    minutes,
    verdict: buildVerdict(rewrites, gaps, recoverable, lockedIn),
  };
}
