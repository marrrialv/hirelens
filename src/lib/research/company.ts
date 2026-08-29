import { UNKNOWN_COMPANY } from "@/lib/types";
import type { CompanyIntel, CompanyClaim, ParsedJob } from "@/lib/types";

/**
 * Company intelligence.
 *
 * Two hard rules, enforced by the type system rather than by convention:
 *
 *  1. Every claim carries a `basis` — `observed` (traceable to a public source
 *     we can link) or `inferred` (a reading of the listing itself). The UI
 *     renders these differently and never blurs them.
 *  2. We never invent hiring statistics, interview pass rates, or recruiter
 *     behaviour. Where we have nothing, we say "limited public evidence".
 *
 * `KNOWN_COMPANIES` is a small curated set used for the demo experience. In
 * production this is where a real research provider (web search + retrieval
 * with citations) would plug in behind the same interface.
 */

interface CompanyRecord {
  name: string;
  aliases: string[];
  summary: string;
  sources: { label: string; url: string }[];
  values: CompanyClaim[];
  hiringSignals: CompanyClaim[];
  commonBackgrounds: string[];
  interviewSignals: CompanyClaim[];
  conversationTopics: string[];
  watchOuts: string[];
}

const KNOWN_COMPANIES: CompanyRecord[] = [
  {
    name: "Stripe",
    aliases: ["stripe", "stripe inc", "stripe, inc."],
    summary:
      "Payments and financial infrastructure company. Its products are primarily APIs consumed by other developers, which shapes both what it builds and how it evaluates engineers.",
    sources: [
      { label: "Stripe engineering blog", url: "https://stripe.com/blog/engineering" },
      { label: "Stripe careers", url: "https://stripe.com/jobs" },
      { label: "Stripe API reference", url: "https://docs.stripe.com/api" },
    ],
    values: [
      {
        text: "API design quality is treated as a product surface, not an implementation detail — its public API reference is unusually detailed and versioned.",
        basis: "observed",
        source: "Stripe API reference",
      },
      {
        text: "Correctness and reliability are load-bearing: the systems move money, so failure modes are discussed openly in its engineering writing.",
        basis: "observed",
        source: "Stripe engineering blog",
      },
      {
        text: "Written communication carries weight — the company publishes long-form technical writing and is known for a writing-heavy internal culture.",
        basis: "observed",
        source: "Stripe engineering blog",
      },
    ],
    hiringSignals: [
      {
        text: "Backend listings typically emphasise distributed systems, data correctness and API design over any single framework.",
        basis: "inferred",
      },
      {
        text: "Production ownership — on-call, incident response, operating what you build — is commonly named in engineering listings.",
        basis: "inferred",
      },
    ],
    commonBackgrounds: [
      "Infrastructure or platform engineering at a company with meaningful transaction volume",
      "Backend engineering in a regulated or correctness-critical domain",
      "Developer-tools or API-product engineering",
    ],
    interviewSignals: [
      {
        text: "Expect an emphasis on how you reason about failure, consistency and edge cases rather than on algorithm puzzles alone.",
        basis: "inferred",
      },
      {
        text: "Be ready to justify design tradeoffs out loud — the culture rewards explicit reasoning.",
        basis: "inferred",
      },
    ],
    conversationTopics: [
      "How they think about API versioning and backwards compatibility over long horizons",
      "Where idempotency and exactly-once semantics break down in practice",
      "How the team balances shipping speed against correctness in a money-movement path",
    ],
    watchOuts: [
      /*
       * "Interview processes at companies of this size are typically
       * multi-stage; plan for several weeks end to end" used to be the first
       * line here. It is true of essentially every employer above fifty people,
       * so it told a candidate nothing about *this* one — filler that made the
       * section look researched while carrying no information. The remaining
       * line is specific enough to change what someone writes.
       */
      "A strong general backend CV can still read as generic here if it does not show correctness-critical work.",
    ],
  },
  {
    name: "Linear",
    aliases: ["linear", "linear app", "linear.app"],
    summary:
      "Issue tracking and project planning product for software teams, known publicly for a strong opinion on interface craft and application performance.",
    sources: [
      { label: "Linear — method & product writing", url: "https://linear.app/method" },
      { label: "Linear careers", url: "https://linear.app/careers" },
    ],
    values: [
      {
        text: "Product craft and performance are stated positioning, not incidental — the company publishes its product philosophy openly.",
        basis: "observed",
        source: "Linear — method & product writing",
      },
      {
        text: "Small teams with broad individual scope; roles tend to span more of the stack than at larger companies.",
        basis: "observed",
        source: "Linear careers",
      },
    ],
    hiringSignals: [
      {
        text: "Listings tend to favour engineers who can own a feature end to end rather than specialists in one layer.",
        basis: "inferred",
      },
      {
        text: "Evidence of taste — things you have built that are noticeably well made — carries unusual weight here.",
        basis: "inferred",
      },
    ],
    commonBackgrounds: [
      "Product engineering at a small, design-led team",
      "Performance-sensitive frontend or realtime sync work",
      "Founders and early engineers of developer-facing products",
    ],
    interviewSignals: [
      {
        text: "Expect practical, product-shaped exercises over abstract algorithm interviews.",
        basis: "inferred",
      },
    ],
    conversationTopics: [
      "How they keep the app fast as the data model grows",
      "Where they draw the line between opinionated defaults and configurability",
    ],
    watchOuts: [
      "Small teams hire narrowly — headcount for any given role may be very limited.",
    ],
  },
];

/*
 * There is no generic watch-out list any more.
 *
 * Two sentences — "treat this as a starting point" and "public information lags
 * reality" — were spread into *every* company's `watchOuts`, curated or not,
 * and rendered in the same list styling as company-specific findings under the
 * heading "Worth being aware of". Two of every company's watch-outs were true
 * of every company on earth.
 *
 * That is the exact shape of an AI-generated report: a real finding padded with
 * filler that survives any input. The caveat they were making is real, but it
 * belongs once, in the page's own framing, not disguised as research output.
 */

function findCompany(name: string): CompanyRecord | null {
  const needle = name.trim().toLowerCase();
  if (!needle || needle === "unknown company") return null;
  return (
    KNOWN_COMPANIES.find(
      (record) =>
        record.aliases.includes(needle) ||
        needle.startsWith(record.name.toLowerCase()),
    ) ?? null
  );
}

/**
 * Derive what we can from the listing alone. This is always honest: the
 * listing is a primary source about what the company says it wants, even when
 * we know nothing else about the company.
 */
function fromListing(job: ParsedJob): CompanyIntel {
  /*
   * Counted the same way the analysis counts them.
   *
   * Dispositions ("works well under pressure") are parsed as requirements but
   * never scored, because no reading of a CV establishes whether someone has
   * one. The analysis page therefore counts scored rows, while this page
   * counted every parsed requirement — so the two screens quoted different
   * totals for the same listing, a few clicks apart, and neither said why.
   *
   * Excluding soft traits here makes both pages describe the same thing.
   */
  const scoreable = job.requirements.filter((r) => r.kind !== "soft");
  const required = scoreable.filter((r) => r.importance === "required");
  const preferred = scoreable.filter((r) => r.importance === "preferred");

  const values: CompanyClaim[] = [];
  if (required.length) {
    values.push({
      text: `The listing names ${required.map((r) => r.label).join(", ")} as required, which is the clearest signal available about what the team actually needs.`,
      basis: "observed",
      source: "The job listing",
    });
  }
  if (job.responsibilities.length) {
    values.push({
      text: `Day-to-day scope, in their words: “${job.responsibilities[0].slice(0, 200).trim()}”`,
      basis: "observed",
      source: "The job listing",
    });
  }

  return {
    company: job.company,
    summary:
      job.company === UNKNOWN_COMPANY
        ? "We could not identify the company from the text provided, so this section is built from the listing alone."
        : `We have limited public evidence about ${job.company}. Everything below is derived from the listing itself and is labelled accordingly.`,
    hasDeepResearch: false,
    sources: job.sourceUrl
      ? [{ label: "The job listing you provided", url: job.sourceUrl }]
      : [{ label: "The job description you pasted", url: null }],
    values,
    hiringSignals: [
      required.length
        ? {
            text: `${required.length} skill${required.length === 1 ? " is" : "s are"} stated as required and ${preferred.length} as preferred. Required items are the screening bar; preferred items rarely block an application.`,
            basis: "observed" as const,
            source: "The job listing",
          }
        : {
            text: "The listing does not separate required from preferred skills, which usually means the bar is softer than a strict reading suggests.",
            basis: "inferred" as const,
          },
      job.minYears !== null
        ? {
            text: `They ask for ${job.minYears}+ years. Stated year ranges are typically a proxy for scope rather than a hard filter.`,
            basis: "inferred" as const,
          }
        : {
            text: "No years-of-experience range is stated, which widens the plausible candidate pool.",
            basis: "observed" as const,
            source: "The job listing",
          },
    ],
    commonBackgrounds: [],
    interviewSignals: [
      {
        text: "Without public interview information for this company, prepare against the listing itself — every required skill is a fair question.",
        basis: "inferred",
      },
    ],
    conversationTopics: job.responsibilities
      .slice(0, 3)
      .map(
        (responsibility) =>
          `Ask how success is measured for “${responsibility.slice(0, 150).replace(/[.;:,]+$/, "").trim()}”`,
      ),
    watchOuts: [
      "Limited public evidence. We have not found enough sourced material about this company to make claims about how it hires.",
    ],
  };
}

export async function researchCompany(job: ParsedJob): Promise<CompanyIntel> {
  const record = findCompany(job.company);
  if (!record) return fromListing(job);

  const listingIntel = fromListing(job);

  return {
    company: record.name,
    summary: record.summary,
    hasDeepResearch: true,
    sources: record.sources.map((source) => ({ label: source.label, url: source.url })),
    values: record.values,
    // Listing-derived signals sit alongside curated ones — the listing is the
    // most current source we have, so it is never discarded.
    hiringSignals: [...record.hiringSignals, ...listingIntel.hiringSignals],
    commonBackgrounds: record.commonBackgrounds,
    interviewSignals: record.interviewSignals,
    conversationTopics: [...record.conversationTopics, ...listingIntel.conversationTopics].slice(0, 5),
    watchOuts: record.watchOuts,
  };
}

/**
 * What the listing itself asks for.
 *
 * Named for what it actually is. This was documented as feeding a "what
 * successful candidates tend to have" panel, which is a claim about hires; the
 * function only ever reads `job.requirements`.
 */
export function hiringProfile(job: ParsedJob, intel: CompanyIntel) {
  return {
    skills: job.requirements
      .filter((requirement) => requirement.importance === "required")
      .map((requirement) => requirement.label)
      .slice(0, 8),
    background: intel.commonBackgrounds.length
      ? intel.commonBackgrounds
      : ["Limited public evidence — nothing sourced to report here."],
    experience:
      job.minYears !== null
        ? `This listing asks for ${job.minYears}${job.maxYears ? `–${job.maxYears}` : "+"} years.`
        : "This listing does not state an experience range.",
    education: job.education
      ? `The listing mentions: ${job.education}`
      : "The listing states no education requirement.",
  };
}
