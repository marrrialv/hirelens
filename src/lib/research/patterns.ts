import type {
  AnalysisResult,
  JobRequirement,
  ParsedJob,
  Seniority,
} from "@/lib/types";
import { UNKNOWN_COMPANY } from "@/lib/types";
import { countOf, plural } from "@/lib/utils";

/**
 * Patterns across the listings this user has actually analysed.
 *
 * ## Why this exists
 *
 * The company section used to be a curated paragraph — "Payments and financial
 * infrastructure company, its products are primarily APIs" — plus readings of
 * the one listing in front of you. The paragraph is a worse version of the
 * company's own About page, and a candidate can get it from Google in less time
 * than it takes to open this tab.
 *
 * What Google cannot tell them is what *this product* holds: the listings they
 * have already run through it, parsed into requirements. If someone has
 * analysed four backend roles at the same employer, "Kubernetes is required in
 * all four" is a fact about how that employer hires, counted rather than
 * asserted, and it is the sort of thing that changes what you put at the top of
 * a CV.
 *
 * ## The rule this file exists to enforce
 *
 * **A pattern needs more than one listing.** Every count here is over a real
 * corpus with a stated denominator, and a corpus of one produces nothing —
 * `null`, and the UI says so. Reporting "100% of listings require Kubernetes"
 * from a single posting is the exact fabrication the brief prohibits, and it is
 * the easiest one to commit by accident.
 */

/** The minimum corpus size before anything here is worth saying. */
const MIN_CORPUS = 2;

/** A requirement that recurs, with the arithmetic behind it. */
export interface RecurringRequirement {
  label: string;
  canonical: string;
  /** Listings that named it. */
  count: number;
  /** Listings in the corpus. */
  of: number;
  /** Named as required, rather than preferred, in this many. */
  requiredIn: number;
  /** True when it also appears in the listing being viewed. */
  inThisListing: boolean;
}

export interface CompanyPatterns {
  /** How the corpus was chosen, for the reader. */
  scope: "company" | "role";
  scopeLabel: string;
  corpus: number;
  /** Requirements appearing in more than one listing, most frequent first. */
  recurring: RecurringRequirement[];
  /** Requirements that were *required* every time they appeared. */
  nonNegotiable: RecurringRequirement[];
  seniority: {
    /** Distinct seniority levels seen, with counts. */
    levels: { level: Seniority; count: number }[];
    /** Years-of-experience floors that were actually stated. */
    yearsStated: number[];
    /** Listings that stated no floor at all. */
    silentOn: number;
  };
  /** Education or certification lines that recurred, verbatim. */
  qualifications: { text: string; count: number }[];
  /** Requirements in this listing that appear in no other — what is unusual here. */
  uniqueToThis: string[];
}

/** Companies match on a squashed name so "Acme, Inc." meets "acme inc". */
function normaliseCompany(name: string): string {
  return name
    .toLowerCase()
    .replace(/[.,]/g, "")
    .replace(/\b(inc|llc|ltd|limited|plc|gmbh|corp|corporation|co)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Distinctive title words, for grouping "Senior Backend Engineer" with "Backend Engineer". */
function titleTokens(title: string): Set<string> {
  const drop = new Set([
    "senior", "junior", "staff", "principal", "lead", "mid", "level", "i", "ii",
    "iii", "sr", "jr", "the", "and", "of", "for", "a", "an",
  ]);
  return new Set(
    (title.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((word) => !drop.has(word)),
  );
}

function sharesRole(a: string, b: string): boolean {
  const left = titleTokens(a);
  const right = titleTokens(b);
  if (!left.size || !right.size) return false;
  let shared = 0;
  for (const token of left) if (right.has(token)) shared += 1;
  return shared >= Math.min(2, Math.min(left.size, right.size));
}

/**
 * Choose the corpus, and say which one was chosen.
 *
 * Same employer is the stronger signal and is preferred whenever there is
 * enough of it. Failing that, the same *kind of role* across employers still
 * answers "what does this market keep asking for", which is a different and
 * still useful question — so the scope is labelled rather than blurred.
 */
function chooseCorpus(
  job: ParsedJob,
  history: AnalysisResult[],
): { scope: CompanyPatterns["scope"]; scopeLabel: string; jobs: ParsedJob[] } | null {
  const named = job.company !== UNKNOWN_COMPANY;
  const target = normaliseCompany(job.company);

  const sameCompany = named
    ? history.filter((entry) => normaliseCompany(entry.job.company) === target)
    : [];

  if (sameCompany.length >= MIN_CORPUS) {
    return {
      scope: "company",
      scopeLabel: job.company,
      jobs: sameCompany.map((entry) => entry.job),
    };
  }

  const sameRole = history.filter((entry) => sharesRole(entry.job.title, job.title));
  if (sameRole.length >= MIN_CORPUS) {
    return {
      scope: "role",
      scopeLabel: job.title,
      jobs: sameRole.map((entry) => entry.job),
    };
  }

  return null;
}

/** Requirements keyed by canonical, so aliases of one skill count once per listing. */
function requirementsByListing(jobs: ParsedJob[]): Map<string, JobRequirement>[] {
  return jobs.map((entry) => {
    const map = new Map<string, JobRequirement>();
    for (const requirement of entry.requirements) {
      // Keep the stronger importance if a listing names something twice.
      const existing = map.get(requirement.canonical);
      if (!existing || (existing.importance !== "required" && requirement.importance === "required")) {
        map.set(requirement.canonical, requirement);
      }
    }
    return map;
  });
}

export function buildPatterns(
  job: ParsedJob,
  history: AnalysisResult[],
): CompanyPatterns | null {
  const corpus = chooseCorpus(job, history);
  if (!corpus) return null;

  const perListing = requirementsByListing(corpus.jobs);
  const total = perListing.length;

  /* ------------------------------------------------ Recurring skills --- */

  const tally = new Map<
    string,
    { label: string; count: number; requiredIn: number }
  >();

  for (const listing of perListing) {
    for (const [canonical, requirement] of listing) {
      const entry = tally.get(canonical) ?? {
        label: requirement.label,
        count: 0,
        requiredIn: 0,
      };
      entry.count += 1;
      if (requirement.importance === "required") entry.requiredIn += 1;
      tally.set(canonical, entry);
    }
  }

  const thisListing = new Set(job.requirements.map((r) => r.canonical));

  const recurring: RecurringRequirement[] = [...tally.entries()]
    .filter(([, entry]) => entry.count >= 2)
    .map(([canonical, entry]) => ({
      label: entry.label,
      canonical,
      count: entry.count,
      of: total,
      requiredIn: entry.requiredIn,
      inThisListing: thisListing.has(canonical),
    }))
    .sort((a, b) => b.count - a.count || b.requiredIn - a.requiredIn)
    .slice(0, 10);

  /*
   * "Non-negotiable" means required every single time it was mentioned — not
   * merely frequent. A skill named in four listings and required in one is a
   * nice-to-have that keeps coming up, which is a different fact.
   */
  const nonNegotiable = recurring.filter(
    (entry) => entry.requiredIn === entry.count && entry.count >= 2,
  );

  /* ---------------------------------------------------- Seniority --- */

  const levelCounts = new Map<Seniority, number>();
  const yearsStated: number[] = [];
  let silentOn = 0;

  for (const entry of corpus.jobs) {
    if (entry.seniority) {
      levelCounts.set(entry.seniority, (levelCounts.get(entry.seniority) ?? 0) + 1);
    }
    if (typeof entry.minYears === "number") yearsStated.push(entry.minYears);
    else silentOn += 1;
  }

  /* ------------------------------------------------ Qualifications --- */

  const educationTally = new Map<string, number>();
  for (const entry of corpus.jobs) {
    if (!entry.education) continue;
    const key = entry.education.replace(/\s+/g, " ").trim();
    educationTally.set(key, (educationTally.get(key) ?? 0) + 1);
  }

  /* -------------------------------------------- What is unusual here --- */

  const uniqueToThis = job.requirements
    .filter((requirement) => (tally.get(requirement.canonical)?.count ?? 0) <= 1)
    .filter((requirement) => requirement.importance === "required")
    .map((requirement) => requirement.label)
    .slice(0, 6);

  return {
    scope: corpus.scope,
    scopeLabel: corpus.scopeLabel,
    corpus: total,
    recurring,
    nonNegotiable,
    seniority: {
      levels: [...levelCounts.entries()]
        .map(([level, count]) => ({ level, count }))
        .sort((a, b) => b.count - a.count),
      yearsStated: yearsStated.sort((a, b) => a - b),
      silentOn,
    },
    qualifications: [...educationTally.entries()]
      .filter(([, count]) => count >= 2)
      .map(([text, count]) => ({ text, count }))
      .sort((a, b) => b.count - a.count),
    uniqueToThis,
  };
}

/**
 * The patterns as sentences, each carrying its own arithmetic.
 *
 * Written here rather than in the component so the denominators travel with the
 * claims: a reader can check every one of these against the listings in their
 * own account, which is the difference between intelligence and atmosphere.
 */
export function describePatterns(patterns: CompanyPatterns): string[] {
  const lines: string[] = [];
  const where =
    patterns.scope === "company"
      ? `the ${countOf(patterns.corpus, "listing")} you have analysed from ${patterns.scopeLabel}`
      : `the ${countOf(patterns.corpus, "listing")} you have analysed for roles like this one`;

  if (patterns.nonNegotiable.length) {
    const named = patterns.nonNegotiable
      .slice(0, 3)
      .map((entry) => `${entry.label} (${entry.count}/${entry.of})`)
      .join(", ");
    lines.push(
      `Across ${where}, ${named} ${patterns.nonNegotiable.length === 1 ? "was" : "were"} named as required every time ${patterns.nonNegotiable.length === 1 ? "it" : "they"} appeared.`,
    );
  }

  const frequent = patterns.recurring.filter(
    (entry) => !patterns.nonNegotiable.some((n) => n.canonical === entry.canonical),
  );
  if (frequent.length) {
    const named = frequent
      .slice(0, 3)
      .map((entry) => `${entry.label} (${entry.count}/${entry.of})`)
      .join(", ");
    lines.push(
      `${named} ${frequent.length === 1 ? "recurs" : "recur"} without always being mandatory — worth covering, not worth leading with.`,
    );
  }

  const { yearsStated, silentOn, levels } = patterns.seniority;
  if (yearsStated.length) {
    const low = yearsStated[0];
    const high = yearsStated[yearsStated.length - 1];
    lines.push(
      low === high
        ? `Every listing that stated a floor asked for ${countOf(low, "year")} (${yearsStated.length}/${patterns.corpus}).`
        : `Stated experience floors ranged from ${low} to ${high} years across ${yearsStated.length} of ${patterns.corpus} listings${silentOn ? `; ${silentOn} named none` : ""}.`,
    );
  }

  if (levels.length > 1) {
    const named = levels.reduce((total, entry) => total + entry.count, 0);
    lines.push(
      `Seniority varied across ${named} of ${patterns.corpus} listings: ${levels
        .map((entry) => `${entry.level} (${entry.count})`)
        .join(", ")}. The same employer hires this function at more than one level, so the title you apply to is worth choosing deliberately.`,
    );
  }

  for (const qualification of patterns.qualifications) {
    lines.push(
      `“${qualification.text}” appeared in ${qualification.count} of ${patterns.corpus} listings.`,
    );
  }

  if (patterns.uniqueToThis.length) {
    /*
     * Carries its denominator like every other line here. "Required here and
     * nowhere else" is a claim about the other listings as much as this one,
     * and without the count a reader cannot tell whether "nowhere else" means
     * one other posting or nine.
     */
    lines.push(
      `Required here and in none of the other ${countOf(patterns.corpus - 1, "listing")}: ${patterns.uniqueToThis.join(", ")}. ${plural(patterns.uniqueToThis.length, "This is", "These are")} what makes this posting different.`,
    );
  }

  return lines;
}
