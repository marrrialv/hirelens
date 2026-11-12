import { UNKNOWN_COMPANY } from "@/lib/types";
import type { JobRequirement, ParsedJob, Seniority } from "@/lib/types";
import { detectSkills } from "./taxonomy";
import {
  extractRequirements,
  requirementTokens,
  type ExtractedRequirement,
} from "./requirements";
import { joinWrappedLines } from "./lines";
import { rankIndustries } from "./industries";

/**
 * Structured job-listing extraction.
 *
 * Works on pasted text or on text fetched from a listing URL. Like the CV
 * parser, every requirement keeps the line it was found on so the results page
 * can quote the listing rather than paraphrase it.
 */

/**
 * Section headings.
 *
 * ## Why these are written with an optional qualifier prefix
 *
 * The patterns were anchored hard at `^requirements`, so *"Essential
 * requirements"* — one of the most common headings in UK listings — matched
 * nothing. Its contents fell into the unclassified bucket and were dropped
 * without a word: a teaching post lost Qualified Teacher Status, its single
 * most important requirement. The listing stated it plainly; the parser simply
 * never looked at the section.
 *
 * Every qualifier a real listing puts in front of these words is now optional,
 * which is a rule rather than a list of the ones we happened to hit.
 */
const HEADING_QUALIFIER = String.raw`(?:essential|key|core|main|minimum|basic|general|primary|specific|technical|your|our|the|required|role)?\s*`;

const REQUIRED_HEADINGS = new RegExp(
  String.raw`^${HEADING_QUALIFIER}(requirements?|qualifications?|experience (?:required|needed)|skills?(?:\s*(?:and|&)\s*experience)?|what (?:you|we)('|’)?ll need|what (?:you|we) will need|you (?:should |must )?have|must[- ]haves?|about you|who you are|what we(?:'|’)?re looking for|we(?:'|’)?re looking for|the ideal candidate|ideal candidate|candidate profile|person specification|essential criteria|essential|you are|you bring|what you bring|your (?:profile|background|experience|skills|qualifications)|we need|what we need|about the person|the person|key (?:skills|requirements)|skills required)\b`,
  "i",
);

const PREFERRED_HEADINGS =
  /^(?:it would be |it'?s )?(nice[- ]to[- ]have|preferred|preferable|bonus|plus(es)?|preferred qualifications|great to have|good to have|additionally|desirable|desired|advantageous|beneficial|extra credit|added bonus|even better|also nice)\b/i;

const RESPONSIBILITY_HEADINGS =
  /^(?:key |main |core |your |primary )?(responsibilities|what you('|’)?ll do|what you will do|what you(?:'|’)?ll be doing|you will|you(?:'|’)ll(?: be)?|what you(?:'|’)?ll own|the role|about the role|role overview|role summary|day[- ]to[- ]day|in this role|your impact|the impact|what the (?:job|role) (?:involves|entails)|duties|the opportunity|the job|the team|purpose of the role|scope of the role|about this role)\b/i;

/**
 * Sections that are not about the candidate at all.
 *
 * ## The bug this fixes
 *
 * There was no bucket for these, and that is exactly why they became
 * requirements. `bucketLines` only recognised three headings; anything else
 * left `current` pointing at whatever section preceded it. So "What we offer"
 * did not start a benefits section — it *continued the requirements section*,
 * and every line under it was scored as something the candidate had failed to
 * evidence. Real analyses told people they fell short of "What we offer",
 * "Competitive compensation", "Tips shared equally" and "NHS pension".
 *
 * Naming them is only half the fix; the other half is that an **unrecognised**
 * heading now also ends the section (see `bucketLines`), so the next unusual
 * heading nobody anticipated cannot reopen the same hole.
 */
/**
 * Is this line a section heading of any kind?
 *
 * The one place that answers the question, so the section splitter and the
 * company detector can never disagree about it.
 */
export function isSectionHeading(line: string): boolean {
  const heading = line.replace(/[:•\-–—]+$/, "").trim();
  return (
    PREFERRED_HEADINGS.test(heading) ||
    EXCLUDED_HEADINGS.test(heading) ||
    REQUIRED_HEADINGS.test(heading) ||
    RESPONSIBILITY_HEADINGS.test(heading) ||
    SECTION_HEADING.test(heading)
  );
}

const EXCLUDED_HEADINGS =
  /^(?:our |the |a )?(what we offer|we offer|our offer|what(?:'|’)?s on offer|in return|the package|the benefits|what you(?:'|’)?ll get|what(?:'|’)?s in it for you|benefits?|perks?|compensation|salary|pay|package|remuneration|rewards?|why (?:join|work|us)|about (?:us|the company|our company|the team|the organisation|the organization)|who we are|our (?:mission|values|story|culture|commitment)|company (?:overview|profile|background)|equal opportunit\w*|diversity|inclusion|accessibility|how to apply|application process|apply now|to apply|next steps|interview process|hiring process|note to (?:agencies|recruiters)|agencies|recruiters|legal|disclaimer|privacy|contact)\b/i;

const COMPENSATION_RE =
  /(\$\s?\d{2,3}[,\d]*\s*(?:-|–|to)\s*\$?\s?\d{2,3}[,\d]*|\b\d{2,3}k\s*(?:-|–|to)\s*\d{2,3}k\b)/i;

/**
 * Level detection.
 *
 * `(?:\w+\s+){0,3}` between the level word and the discipline noun is the whole
 * point: titles are `Staff Data Engineer`, `Principal Machine Learning
 * Engineer`, `Lead Platform Engineer`. The previous form hardcoded an optional
 * literal "software", so every title whose discipline was anything else fell
 * through to `null` — and a listing that says "Staff" in its own title was
 * scored as though it stated no level at all, at 10% of the total.
 *
 * The discipline noun is a group rather than just "engineer" so the same rule
 * covers designers, scientists and analysts without another pattern each.
 */
const DISCIPLINE = "(?:engineer|developer|designer|scientist|analyst|architect|researcher)";
const LEVEL = (level: string) =>
  new RegExp(String.raw`\b(?:${level})\s+(?:\w+\s+){0,3}${DISCIPLINE}s?\b`, "i");

/**
 * Patterns safe to run over the whole listing.
 *
 * Each requires a level word *attached to a discipline noun*, so it cannot fire
 * on incidental prose.
 */
const SENIORITY_ANYWHERE: { re: RegExp; value: Seniority }[] = [
  { re: /\b(head of engineering|vp engineering)\b/i, value: "director" },
  { re: LEVEL("principal|distinguished|fellow"), value: "principal" },
  { re: /\b(engineering manager|people manager)\b/i, value: "manager" },
  { re: LEVEL("staff|lead"), value: "staff" },
];

/**
 * Bare level words — title only.
 *
 * "senior" unqualified is far too common in body prose to be evidence of
 * anything. A listing for an **Associate** was classified as a senior role
 * because the responsibilities said "reporting to senior management" and
 * "materials for senior stakeholders". The candidate was then told they were
 * under-levelled for a job that is, in fact, a step below them.
 *
 * These only run against the title, where the word means what it says.
 */
const SENIORITY_IN_TITLE: { re: RegExp; value: Seniority }[] = [
  { re: /\b(director|head of|chief|vp|vice president)\b/i, value: "director" },
  { re: /\b(principal|distinguished|fellow)\b/i, value: "principal" },
  { re: /\b(manager|management)\b/i, value: "manager" },
  { re: /\b(staff|lead)\b/i, value: "staff" },
  { re: /\b(senior|sr\.?)\b/i, value: "senior" },
  { re: /\b(junior|jr\.?|associate|analyst|new grad|entry[- ]level|graduate)\b/i, value: "junior" },
  { re: /\bintern(ship)?\b/i, value: "intern" },
];

/**
 * Ways a listing refers to itself without naming itself.
 *
 * These are not employers. Accepting one produces a header reading
 * "The Firm · Associate", which looks like a successful parse and is not — and
 * unlike "Unknown company" it gives the reader no signal that anything was
 * missed.
 */
const GENERIC_EMPLOYER =
  /^(the\s+)?(firm|company|client|organisation|organization|business|team|group|employer|role|position|department|division)$|^(we|our\s+\w+)$/i;

const REQUIRED_MARKERS =
  /\b(required|must have|must be|you have|minimum of|at least|strong (experience|background)|proven|demonstrated|expertise in|proficiency in|solid (experience|understanding))\b/i;

const PREFERRED_MARKERS =
  /\b(nice to have|preferred|a plus|bonus|ideally|familiarity with|exposure to|experience with .* is a plus|desirable)\b/i;


/**
 * The domain, plus the line that gave it away.
 *
 * Classifying the industry is only half of it — a recommendation that says
 * "this role sits in payments" has to be able to show *where* it read that, or
 * it is asking the candidate to take the classification on trust. So the
 * matching line comes back with the label.
 */
function detectIndustry(
  text: string,
  lines: string[],
): { industry: string | null; industryEvidence: string | null } {
  // Ranked by where the words sit, not by list order — see `rankIndustries`.
  const best = rankIndustries(text, lines)[0];
  if (!best) return { industry: null, industryEvidence: null };
  return { industry: best.label, industryEvidence: best.evidence };
}

function isBullet(line: string) {
  return /^\s*([•▪◦*\-–—]|\d+[.)])\s+/.test(line);
}

function stripBullet(line: string) {
  return line.replace(/^\s*([•▪◦*\-–—]|\d+[.)])\s+/, "").trim();
}

type Bucket = "none" | "required" | "preferred" | "responsibilities" | "excluded";

export interface BucketResult {
  buckets: Record<Bucket, string[]>;
  /**
   * Bullet lines that ended a requirement section by looking like a heading.
   *
   * Kept so nothing is discarded without the caller being able to see it — the
   * parser must never silently drop a requirement, and "the heuristic ate it"
   * is exactly the kind of silence that hid the missing QTS for months.
   */
  unclassifiedBullets: string[];
}

/**
 * Split a listing into its sections.
 *
 * ## The rule that matters
 *
 * A heading-shaped line that matches none of the known headings **ends the
 * current section** rather than being swallowed into it. Previously an
 * unrecognised heading left `current` where it was, so everything after
 * "What we offer" kept accumulating as requirements.
 *
 * That is bounded by one condition: the section must already have taken a
 * bullet. Listings that write requirements as plain prose lines have no bullets
 * to distinguish content from headings, and breaking out on every short line
 * there would drop real requirements. Once a section has shown that its items
 * are bullets, a non-bullet short line inside it is a heading — which is true
 * of essentially every listing that uses bullets at all.
 *
 * Together: named non-requirement sections are excluded by name, and unnamed
 * ones are excluded by shape. Neither depends on having seen that particular
 * heading before.
 */
function bucketLines(lines: string[]): BucketResult {
  const buckets: Record<Bucket, string[]> = {
    none: [],
    required: [],
    preferred: [],
    responsibilities: [],
    excluded: [],
  };
  const unclassifiedBullets: string[] = [];

  let current: Bucket = "none";
  let sawBulletInSection = false;

  const enter = (bucket: Bucket) => {
    current = bucket;
    sawBulletInSection = false;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    const heading = line.replace(/[:•\-–—]+$/, "").trim();
    const bullet = isBullet(line);
    const headingShaped = heading.length <= 60 && !bullet;

    if (headingShaped) {
      // Order matters: "Preferred qualifications" must not be read as a
      // requirements heading because it contains "qualifications".
      if (PREFERRED_HEADINGS.test(heading)) {
        enter("preferred");
        continue;
      }
      if (EXCLUDED_HEADINGS.test(heading)) {
        enter("excluded");
        continue;
      }
      if (REQUIRED_HEADINGS.test(heading)) {
        enter("required");
        continue;
      }
      if (RESPONSIBILITY_HEADINGS.test(heading)) {
        enter("responsibilities");
        continue;
      }

      /*
       * An unrecognised heading inside a bulleted section closes it.
       *
       * Without this, one unfamiliar heading — "Our commitment to you", "A note
       * on hybrid working" — reopens the exact hole that made "What we offer" a
       * scored requirement.
       */
      if (current !== "none" && current !== "excluded" && sawBulletInSection) {
        enter("none");
        continue;
      }
    }

    if (bullet) sawBulletInSection = true;
    buckets[current].push(line);
  }

  /*
   * Bullets that never reached a section are reported, not discarded silently.
   * They are still used as the fallback when no requirements section was found
   * at all; this list exists so a listing whose requirements went missing can
   * say so.
   */
  for (const line of buckets.none) {
    if (isBullet(line)) unclassifiedBullets.push(stripBullet(line));
  }

  return { buckets, unclassifiedBullets };
}

/**
 * The title decides the level; the body may only confirm a qualified pattern.
 *
 * Title first, because a listing that names its own level in its title is
 * stating it. Only then the body, and only with patterns that bind a level word
 * to a discipline noun.
 */
function detectSeniority(title: string, body: string): Seniority | null {
  for (const { re, value } of SENIORITY_IN_TITLE) {
    if (re.test(title)) return value;
  }
  for (const { re, value } of SENIORITY_ANYWHERE) {
    if (re.test(body)) return value;
  }
  return null;
}

function detectYears(text: string): { min: number | null; max: number | null } {
  const range = text.match(/(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*\+?\s*(?:years?|yrs?)/i);
  if (range) return { min: Number(range[1]), max: Number(range[2]) };
  const single = text.match(/(\d{1,2})\s*\+?\s*(?:years?|yrs?)/i);
  if (single) return { min: Number(single[1]), max: null };
  return { min: null, max: null };
}

/**
 * Every distinct "N+ years of experience" figure the ad states.
 *
 * Ads contradict themselves — "2+ years" in the opening paragraph, "5+ years
 * of experience" in the requirements — and the score can only use one. More
 * than one figure here means the reader is told which was used, rather than
 * the product quietly picking. Only figures attached to experience count:
 * "founded 10 years ago" is not a requirement.
 */
function experienceYearFigures(text: string): number[] {
  const figures = new Set<number>();
  const re =
    /(\d{1,2})\s*\+?\s*(?:years?|yrs?)(?:['’]s)?\s+(?:of\s+)?(?:experience|professional|relevant|hands-on|industry|working|commercial)/gi;
  for (const match of text.matchAll(re)) figures.add(Number(match[1]));
  return [...figures].sort((a, b) => a - b);
}

function detectWorkMode(text: string): ParsedJob["workMode"] {
  if (/\bhybrid\b/i.test(text)) return "hybrid";
  if (/\b(fully remote|remote[- ]first|100% remote|work from anywhere)\b/i.test(text)) return "remote";
  if (/\bremote\b/i.test(text)) return "remote";
  if (/\b(on-?site|in[- ]office|in person)\b/i.test(text)) return "onsite";
  return null;
}

/**
 * Job titles outside engineering.
 *
 * The original list was ten software words, so any listing without one of them
 * fell through to the literal string "Role" — a real Senior Counsel posting was
 * analysed and displayed as "Role", with the *title* line captured as the
 * company. Nothing about this product is engineering-specific except the
 * vocabulary it was tested against.
 */
const TITLE_WORDS =
  /\b(engineer|developer|designer|scientist|analyst|architect|researcher|manager|director|lead|head|chief|officer|president|counsel|attorney|lawyer|solicitor|barrister|paralegal|accountant|controller|auditor|bookkeeper|consultant|advisor|adviser|specialist|associate|assistant|coordinator|administrator|strategist|marketer|recruiter|nurse|midwife|paramedic|physician|doctor|surgeon|dentist|pharmacist|therapist|counsellor|teacher|tutor|lecturer|professor|editor|writer|copywriter|journalist|producer|buyer|planner|technician|operator|operative|labourer|driver|chef|cook|barista|bartender|server|cashier|stylist|surveyor|electrician|plumber|carpenter|mechanic|welder|representative|partner|intern|apprentice|trainee|clerk|agent|broker|underwriter|actuary|economist|statistician|librarian|archivist|curator|translator|interpreter)\b/i;

/**
 * The title, taken from the vocabulary if possible and from position if not.
 *
 * A listing's first substantial line is its title far more often than not, so
 * that is a better fallback than giving up. It is guarded against the obvious
 * impostors — a location, a section heading, or a sentence.
 */
function detectTitle(lines: string[], text: string): string {
  const trimmed = lines.map((line) => line.trim()).filter(Boolean);

  /*
   * A sentence is not a title. "Brightwave is looking for a rockstar
   * engineer!" contains a title word and is under eighty characters, and it
   * was returned whole — the result page then read "This Brightwave is
   * looking for a rockstar engineer! role". The prose form below reads the
   * title out of exactly this kind of line.
   */
  const sentenceShaped = (line: string) =>
    /[.!?]$/.test(line) || /\b(?:is|are|we|we're|our|you|you'll|looking|seeking|hiring|join|wanted)\b/i.test(line);
  const byVocabulary = trimmed.find(
    (line) => line.length > 4 && line.length < 80 && TITLE_WORDS.test(line) && !sentenceShaped(line),
  );
  if (byVocabulary) {
    return stripCompanySuffix(
      byVocabulary.replace(/^(job title|role|position)\s*[:\-–]\s*/i, "").trim(),
    );
  }

  const labelled = text.match(/^(?:job title|role|position)\s*[:\-–]\s*(.+)$/im);
  if (labelled?.[1]) return stripCompanySuffix(labelled[1].trim());

  /*
   * Titles stated in prose.
   *
   * Plenty of listings never put the title on its own line — one opened "The
   * Firm is looking to recruit an Associate to join the Risk Management team",
   * and the first standalone line was a section heading. Taking the heading
   * gave a role of "Risk management and investment fund
   * compliance:".
   */
  const inProse = text.match(
    /\b(?:recruit|hiring|hire|seeking|looking (?:to recruit|for)|searching for)\s+(?:an?\s+)?([A-Za-z][A-Za-z]*(?:[\s/-][A-Za-z]+){0,4}?)\s*(?:to join|who|that|for|in|with|[.!?]|$)/im,
  );
  if (inProse?.[1] && TITLE_WORDS.test(inProse[1])) {
    const title = inProse[1].trim();
    // Title case, since the listing wrote it mid-sentence.
    return stripCompanySuffix(title.replace(/\b[a-z]/g, (c) => c.toUpperCase()));
  }

  const byPosition = trimmed
    .slice(0, 3)
    .find(
      (line) =>
        line.length > 4 &&
        line.length < 80 &&
        !looksLikeLocation(line) &&
        !SECTION_HEADING.test(line) &&
        // A trailing colon is a heading, never a title.
        !/[:.!?]$/.test(line) &&
        line.split(/\s+/).length <= 10,
    );

  return byPosition ? stripCompanySuffix(byPosition) : "Role";
}

/**
 * Titles are routinely written as "Staff Backend Engineer at Linear". The
 * employer belongs in the company field, not repeated inside the role — a
 * header reading "Linear · Staff Backend Engineer at Linear" is the kind of
 * thing that makes a result look automated.
 */
function stripCompanySuffix(title: string): string {
  const trimmed = title.replace(/\s+[-–—|@]\s+.+$/, "").trim();
  const at = trimmed.match(/^(.+?)\s+at\s+[A-Z].*$/);
  return (at?.[1] ?? trimmed).trim();
}

/** The employer named in a "<title> at <Company>" line, if there is one. */
function companyFromTitleLine(lines: string[]): string | null {
  for (const raw of lines.slice(0, 4)) {
    const line = raw.trim();
    if (!ROLE_WORDS.test(line) || line.length > 100) continue;
    const match = line.match(new RegExp(String.raw`\s+(?:at|@)\s+(${COMPANY_TOKENS})\s*$`));
    if (match) return match[1].trim().replace(/[.,]$/, "");
  }
  return null;
}

const ROLE_WORDS =
  /\b(engineer|developer|manager|designer|scientist|analyst|architect|lead|director|product|intern|specialist|consultant)\b/i;

/**
 * A company name is a run of capitalised tokens — "Stripe", "Acme Payments",
 * "Cloudflare". Crucially it does *not* run on into lowercase prose: an
 * unanchored `[\w .'-]+` will happily swallow "Cloudflare depends on" out of a
 * sentence like "…every team at Cloudflare depends on".
 *
 * The separator is `[ \t]+`, not `\s+`. `\s` matches newlines, so the greedy
 * run crossed a blank line and captured the tail of the preceding heading:
 * "Qualifications & Skills\n\nAcme seeks to hire…" parsed the employer as
 * "Skills\n\nAcme". A company name never spans a line break.
 */
const COMPANY_TOKENS = String.raw`[A-Z][\w&.'-]*(?:[ \t]+(?:[A-Z][\w&.'-]*|of|and|the))*`;

/**
 * Section headings sit exactly where a company name would and are shaped like
 * one — short, capitalised, no punctuation. Without this the parser reads
 * "About the role" as the employer.
 */
const SECTION_HEADING =
  /^(about( (the|us|this|our))?\b|the (role|team|company|position|opportunity)\b|overview\b|summary\b|job (description|summary|details)\b|who we are\b|our (mission|team|story)\b|why (join|work)\b|what you|requirements?\b|qualifications?\b|responsibilities\b|benefits?\b|compensation\b|perks\b|nice to have\b|preferred\b|how to apply\b|apply\b|location\b|salary\b)/i;

/** How much the extraction should be trusted, and therefore what we may say. */
export type CompanyConfidence = "named" | "inferred" | "unknown";

export interface CompanyResult {
  company: string;
  confidence: CompanyConfidence;
}

/**
 * Separators that join a company to its location in a header line.
 *
 * ## The single biggest cause of "Unknown company"
 *
 * Listings overwhelmingly write their header as
 * `Acme Robotics — Berlin, Germany (Hybrid)` or
 * `Northgate Medical Group | Leeds, UK | Full-time`. The old parser tested
 * the whole line with `looksLikeLocation`, which matched — because the line
 * *does* contain a location — and threw the entire line away, employer and all.
 *
 * The line is a composite. Splitting it and judging each segment separately is
 * the fix, and it is a structural one: the same split resolves company,
 * location and work mode from any of these layouts without a rule per board.
 */
const HEADER_SEPARATOR = /\s+[|·•]\s+|\s+[—–]\s+|\s+-\s+/;

/**
 * The head nouns of employer names: legal forms and organisation types.
 *
 * These are what makes "Meridian Robotics" read as a company and "Cardiology
 * Ward" read as a department, in a header where both sit in the same position
 * after the job title. Position cannot tell them apart, and neither can
 * capitalisation — both are title-case proper nouns.
 */
const ORG_HEAD =
  /\b(inc|llc|ltd|limited|plc|llp|gmbh|ag|bv|nv|ab|oy|sa|sas|srl|spa|pty|co|corp|corporation|company|holdings|group|partners|associates|ventures|capital|bank|labs|laboratories|technologies|technology|systems|solutions|software|digital|robotics|dynamics|networks|analytics|sciences|pharma|therapeutics|health|healthcare|medical|clinic|hospital|trust|foundation|institute|academy|school|college|university|studio|studios|agency|consulting|consultancy|advisory|industries|works|collective|media|interactive|games|energy|motors|foods|logistics|freight|retail|insurance|security|cloud)\b/i;

/**
 * Words that mark the remainder as *more job title* rather than an employer.
 *
 * A listing that writes "Registered Nurse — Cardiology Ward" is naming the
 * posting, not the trust that runs it.
 */
const ROLE_QUALIFIER =
  /\b(ward|department|dept|division|directorate|faculty|shift|nights?|weekends?|rota|team|band \d|grade \d|level \d)\b/i;

/**
 * Positive evidence that a fragment names an employer.
 *
 * Used only where position has already been spent — the fragment follows the
 * job title, so "it is not a title word" is not enough to conclude it is a
 * company. Either it is shaped like an organisation name, or the listing says
 * it more than once, which a one-off title qualifier does not do.
 *
 * When neither holds the answer is *no*, and the caller falls through to the
 * weaker strategies and ultimately to "Unknown company". Saying we could not
 * tell is a legitimate answer; inventing an employer is not.
 */
function namesAnEmployer(fragment: string, text: string): boolean {
  const value = clean(fragment);
  if (ORG_HEAD.test(value)) return true;

  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const mentions = text.match(new RegExp(String.raw`\b${escaped}\b`, "gi"));
  if ((mentions?.length ?? 0) >= 2) return true;

  /*
   * A vocabulary cannot enumerate every industry, and this one did not need to.
   *
   * Walked through as a new user, "Senior Backend Engineer - Halewood
   * Diagnostics" reported **Unknown company** — on the headline of the result
   * page, for a listing that names its employer in the first line. The cause
   * was that "diagnostics" is not in ORG_HEAD, and the company is named once so
   * corroboration could not save it. Adding the word would fix that listing and
   * leave the next industry to fail the same way.
   *
   * The structural signal is shape. By the time a fragment reaches here it has
   * already survived `looksLikeCompany`: it is not a location, a section
   * heading, a role word, a job title, an employment type, a pay band, a ward,
   * a labelled field, or a sentence. A multi-word Title Case proper noun that
   * clears all of that, sitting in the employer slot of a header, is an
   * employer — whatever business it happens to be in.
   *
   * Two words minimum, because a single capitalised word in that position is
   * usually a city, and cities are exactly what the positional rule below
   * exists to avoid returning.
   */
  const words = value.split(/\s+/);
  return (
    words.length >= 2 &&
    words.length <= 5 &&
    words.every((word) => /^[A-Z0-9][\w&.'-]*$/.test(word) || /^(of|and|the|for)$/i.test(word))
  );
}

/**
 * Is this fragment plausibly an employer name?
 *
 * Rejects the things that sit in the same position and are not employers: the
 * job title, a location, a section heading, a sentence, and the listing's own
 * generic self-reference ("The Firm").
 */
function looksLikeCompany(fragment: string, title: string): boolean {
  const raw = fragment.trim();
  // Test the sentence-ending punctuation *before* stripping it — the previous
  // form stripped the full stop and then checked for one, so every prose
  // sentence passed a guard written to exclude prose sentences.
  if (/[.:;!?]$/.test(raw)) return false;
  const value = raw.replace(/[.,]$/, "").trim();
  if (value.length < 2 || value.length > 60) return false;
  if (!/^[A-Z0-9]/.test(value)) return false;
  if (value.split(/\s+/).length > 6) return false;
  // "Shift: 06:00 - 14:00" and "Salary: £30,000" sit in the header block and
  // are labelled fields, not employers.
  if (/^[A-Za-z ]{3,20}:\s/.test(raw)) return false;
  // A name is not mostly digits.
  if ((value.replace(/\D/g, "").length / value.length) > 0.3) return false;
  /*
   * Anything the section splitter would treat as a heading is a heading here
   * too.
   *
   * `SECTION_HEADING` was a second, narrower list maintained by hand, so a
   * heading the bucketer knew about — "What the job involves" — was invisible
   * to the company detector and got returned as the employer. One vocabulary,
   * consulted by both, means adding a heading in future cannot fix one and
   * break the other.
   */
  if (isSectionHeading(value)) return false;
  if (looksLikeLocation(value)) return false;
  // A pay band, a shift or a ward sits in the header beside the employer and
  // is shaped like one — "Band 6", "Nights", "Cardiology Ward". None of them
  // is an employer in any position, so the veto belongs here rather than in
  // one caller.
  if (ROLE_QUALIFIER.test(value)) return false;
  if (ROLE_WORDS.test(value) || TITLE_WORDS.test(value)) return false;
  if (value.toLowerCase() === title.toLowerCase()) return false;
  if (GENERIC_EMPLOYER.test(value)) return false;
  // Employment-type words share the header line with the company.
  if (/^(full|part)[- ]time$|^(permanent|contract|temporary|freelance|internship)$/i.test(value)) {
    return false;
  }
  return true;
}

const clean = (value: string) => value.replace(/[.,;:]$/, "").trim();

/**
 * Find the employer.
 *
 * Strategies run strongest-first and each returns a confidence, because the
 * product is not allowed to assert something it guessed. `named` means the
 * listing said so in a form that leaves no doubt; `inferred` means we read it
 * out of prose or a URL and could be wrong; `unknown` means we genuinely
 * could not tell, which is a legitimate answer for an agency listing that
 * withholds the client.
 */
function detectCompany(
  lines: string[],
  text: string,
  url: string | null,
  title: string,
): CompanyResult {
  const head = lines.slice(0, 8).map((line) => line.trim()).filter(Boolean);

  /* 1. An explicit field. Nothing beats the listing labelling it. */
  const labelled = text.match(
    /^(?:company|employer|organisation|organization|practice|firm|school|trust)\s*[:\-–]\s*(.+)$/im,
  );
  if (labelled?.[1] && !GENERIC_EMPLOYER.test(clean(labelled[1]))) {
    return { company: clean(labelled[1]), confidence: "named" };
  }

  /* 2. "<Title> at <Company>" — unambiguous by construction. */
  const fromTitle = companyFromTitleLine(lines);
  if (fromTitle) return { company: clean(fromTitle), confidence: "named" };

  /*
   * 3. A short standalone line in the header block.
   *
   * This runs **before** the composite split, and the order is the fix rather
   * than an optimisation. Listings that put the employer on its own line very
   * often put the location on the next one — "MERIDIAN CONSTRUCTION" above
   * "Birmingham | Permanent". Splitting first meant the location line was
   * examined first and "Birmingham" was returned as the employer, because a
   * bare city name carries no signal that says otherwise. Taking the
   * unambiguous line first removes the guess entirely.
   */
  /*
   * ...but positive evidence outranks position.
   *
   * The reasoning above is right that a bare line often beats a split one, and
   * wrong that it always does. "Staff Platform Engineer - Acme Robotics" over
   * "Berlin" returned **Berlin**: the city is a standalone line, it is not
   * caught by `looksLikeLocation` (which needs a state code, a work mode or a
   * country to fire, and a bare city name has none of them), so it won the
   * order and the real employer one line above was never reached.
   *
   * A city list would be a losing game. What separates the two cases is that
   * "Acme Robotics" carries an organisation head-noun and "Berlin" does not —
   * so a header segment with actual company evidence is taken first, and the
   * positional rule keeps everything it was right about.
   */
  for (const line of head) {
    if (!HEADER_SEPARATOR.test(line)) continue;
    if (/^[A-Za-z ]{3,20}:\s/.test(line)) continue;
    const segment = line
      .split(HEADER_SEPARATOR)
      .map((part) => part.trim())
      .find((part) => looksLikeCompany(part, title) && namesAnEmployer(part, text));
    if (segment) return { company: clean(segment), confidence: "named" };
  }

  const standalone = head.find(
    (line) => !HEADER_SEPARATOR.test(line) && looksLikeCompany(line, title),
  );
  if (standalone) return { company: clean(standalone), confidence: "named" };

  /*
   * 4. A composite header line: "Acme Robotics — Berlin (Hybrid)".
   *
   * Each segment is judged on its own, so the location no longer disqualifies
   * the company standing beside it.
   *
   * Two lines are skipped whole. A line whose *first* segment is the job title
   * is a title with a subtitle — "Registered Nurse — Cardiology Ward" — and its
   * remainder is more title, not an employer. A line with a `Label:` prefix is
   * a field: "Shift: 06:00 - 14:00" split on its dash and offered
   * "14:00, Monday to Friday" as the company.
   */
  for (const line of head) {
    if (!HEADER_SEPARATOR.test(line)) continue;
    if (/^[A-Za-z ]{3,20}:\s/.test(line)) continue;

    const segments = line.split(HEADER_SEPARATOR).map((part) => part.trim());
    const first = segments[0] ?? "";

    /*
     * A title-led line is not automatically a title with a subtitle.
     *
     * "Senior Backend Engineer - Meridian Robotics" and "Registered Nurse —
     * Cardiology Ward" are the same shape, and skipping the line whole — which
     * is what this did — lost the employer in the first case to protect the
     * second. Both orders are common, so the remainder has to be judged on
     * evidence rather than on where it sits.
     */
    if (
      first.toLowerCase() === title.toLowerCase() ||
      TITLE_WORDS.test(first) ||
      ROLE_WORDS.test(first)
    ) {
      const named = segments
        .slice(1)
        .find((part) => looksLikeCompany(part, title) && namesAnEmployer(part, text));
      if (named) return { company: clean(named), confidence: "named" };
      continue;
    }

    const segment = segments.find((part) => looksLikeCompany(part, title));
    if (segment) return { company: clean(segment), confidence: "named" };
  }

  /*
   * 4b. A comma-composite header: "Harbour Analytics, Manchester (hybrid)".
   *
   * The comma is not in HEADER_SEPARATOR — company names contain commas
   * ("Smith, Jones & Co") and a general split would cut them — so it is tried
   * only on lines the other separators left whole, and only a segment that
   * both looks like an employer and carries employer evidence is accepted.
   * A title-led line ("Registered Nurse, Cardiology") is a title with a
   * subtitle and is skipped, as it is above.
   */
  for (const line of head) {
    if (HEADER_SEPARATOR.test(line) || !/,\s+/.test(line)) continue;
    if (/^[A-Za-z ]{3,20}:\s/.test(line)) continue;
    const segments = line.split(/,\s+/).map((part) => part.trim());
    const first = segments[0] ?? "";
    if (first.toLowerCase() === title.toLowerCase() || TITLE_WORDS.test(first) || ROLE_WORDS.test(first)) {
      continue;
    }
    // "Join Ashcombe Legal, a commercial practice" is an introduction, and the
    // strategy below reads the name out of it without the verb.
    if (/^(?:about|join|why|welcome|meet)\b/i.test(first)) continue;
    const named = segments.find((part) => looksLikeCompany(part, title) && namesAnEmployer(part, text));
    if (named) return { company: clean(named), confidence: "named" };
  }

  /*
   * 4. Headings that introduce the employer by name: "About Kestrel Studio",
   * "Join Ashcombe Legal", "Why work at Vantage".
   *
   * These previously matched SECTION_HEADING and were discarded whole, taking
   * the name with them — the parser rejected the one line that answered the
   * question it was asking.
   */
  const introduced = text.match(
    new RegExp(
      // The name may end the line ("About Kestrel Studio") or be followed by an
      // appositive ("Join Ashcombe Legal, a commercial practice in Manchester").
      // Requiring end-of-line missed every listing that wrote the second form.
      String.raw`^(?:about|join|why (?:join|work (?:at|for))|welcome to|meet)\s+(${COMPANY_TOKENS})\s*(?:[,.]|$)`,
      "im",
    ),
  );
  if (introduced?.[1] && !GENERIC_EMPLOYER.test(clean(introduced[1]))) {
    return { company: clean(introduced[1]), confidence: "named" };
  }

  /*
   * 5. Employers that introduce themselves mid-sentence.
   *
   * The verb list used to be six items and missed the single most common
   * sentence in any job advert: "<Company> is an equal opportunity employer."
   * A listing naming itself twice was reported as not naming itself at all.
   *
   * Anchored on a self-referential verb so it reads the employer rather than
   * the first capitalised word in the document.
   */
  const selfReference = [
    ...text.matchAll(
      new RegExp(
        String.raw`\b(${COMPANY_TOKENS})\s+(?:is|are|was|has been)\s+(?:an?\s+|the\s+)?(?:equal opportunit\w*|committed\b|looking\b|seeking\b|hiring\b|recruiting\b|expanding\b|growing\b|[a-z]+\s+(?:agency|company|business|firm|practice|group|studio|consultancy|employer|provider|platform|startup|start-up))` +
          String.raw`|\b(${COMPANY_TOKENS})\s+(?:seeks?|welcomes?|offers?|provides?|builds?|operates?|runs?|delivers?|specialises?|specializes?|works? with|helps?|serves?)\b`,
        "g",
      ),
    ),
  ]
    .map((match) => clean(match[1] ?? match[2] ?? ""))
    .filter(Boolean)
    .find((name) => !GENERIC_EMPLOYER.test(name) && !SECTION_HEADING.test(name) && !TITLE_WORDS.test(name));
  if (selfReference) return { company: selfReference, confidence: "named" };

  /* 7. "at <Company>" anywhere — weaker, so it is only inferred. */
  const atPattern = new RegExp(String.raw`\b(?:at|@)\s+(${COMPANY_TOKENS})`);
  for (const line of lines) {
    const match = line.trim().match(atPattern);
    if (match && !GENERIC_EMPLOYER.test(clean(match[1])) && !SECTION_HEADING.test(clean(match[1]))) {
      return { company: clean(match[1]), confidence: "inferred" };
    }
  }

  /* 8. The host the listing was fetched from. A guess, and labelled as one. */
  if (url) {
    try {
      const host = new URL(url).hostname.replace(/^(www|jobs|boards|careers|apply)\./, "");
      const root = host.split(".")[0];
      if (root && root.length > 1) {
        return {
          company: root.charAt(0).toUpperCase() + root.slice(1),
          confidence: "inferred",
        };
      }
    } catch {
      /* fall through */
    }
  }

  return { company: UNKNOWN_COMPANY, confidence: "unknown" };
}

const WORK_MODE_WORD = /\b(remote|hybrid|on-?site|in[- ]office)\b/i;

/**
 * A location line has a real locality signal — a state/province code, a work
 * mode, or a known country. Requiring one of these avoids matching title
 * fragments like "Senior Software Engineer, Payments".
 */
function looksLikeLocation(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length > 60) return false;
  if (/,\s*[A-Z]{2}\b/.test(trimmed)) return true;
  if (WORK_MODE_WORD.test(trimmed) && trimmed.split(/\s+/).length <= 8) return true;
  return /\b(United States|USA|UK|United Kingdom|Canada|Germany|France|Ireland|Netherlands|Australia|Singapore|India)\b/i.test(
    trimmed,
  );
}

function detectLocation(lines: string[], text: string): string | null {
  const labelled = text.match(/^location\s*[:\-–]\s*(.+)$/im);
  if (labelled) return labelled[1].trim();

  const line = lines
    .slice(0, 8)
    .map((entry) => entry.trim())
    .find((entry) => entry.length > 2 && looksLikeLocation(entry) && !ROLE_WORDS.test(entry));
  if (line) return line;

  const inline = text.match(/\b[A-Z][a-zA-Z .'-]+,\s*[A-Z]{2}\b/);
  return inline?.[0]?.trim() ?? null;
}

function buildRequirements(
  requiredLines: string[],
  preferredLines: string[],
  fallbackText: string,
): JobRequirement[] {
  // A line's own wording can override the section it sits in.
  const classify = (line: string, fallback: "required" | "preferred") =>
    PREFERRED_MARKERS.test(line)
      ? ("preferred" as const)
      : REQUIRED_MARKERS.test(line)
        ? ("required" as const)
        : fallback;

  const toRequirement = (item: ExtractedRequirement): JobRequirement => ({
    label: item.phrase,
    canonical: item.canonical,
    category: item.category,
    importance: item.importance,
    known: item.known,
    kind: item.kind,
    tokens: item.tokens,
    tokenGroups: item.tokenGroups,
    ...(item.alternativeCanonicals?.length
      ? { alternativeCanonicals: item.alternativeCanonicals }
      : {}),
    ...(item.facets?.length ? { facets: item.facets } : {}),
    evidence: item.evidence,
  });

  const extracted = extractRequirements(
    requiredLines.map(stripBullet).filter((line) => line.length >= 3),
    preferredLines.map(stripBullet).filter((line) => line.length >= 3),
    classify,
  );

  if (extracted.length) return extracted.map(toRequirement);

  /*
   * No recognisable requirements section. Fall back to the whole document, and
   * mark everything "preferred" — we cannot claim a requirement is mandatory
   * when we never found the block that would have said so.
   *
   * The fallback stays taxonomy-only on purpose. Phrase extraction reads
   * requirement bullets; pointed at an entire listing it would harvest
   * responsibilities, benefits and boilerplate as though the candidate were
   * being assessed on them.
   */
  return [...detectSkills(fallbackText).values()]
    .map(({ skill, lines }) => ({
      label: skill.label,
      canonical: skill.canonical,
      category: skill.category,
      importance: "preferred" as const,
      known: true,
      kind: "hard" as const,
      tokens: requirementTokens(skill.label),
      tokenGroups: [requirementTokens(skill.label)],
      evidence: [...lines][0]?.slice(0, 240) ?? "",
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function parseJob(text: string, sourceUrl: string | null = null): ParsedJob {
  const normalised = text.replace(/ /g, " ").replace(/\r\n?/g, "\n");
  // Listings wrap their bullets exactly like CVs do; join them before parsing
  // so requirements and responsibilities are whole sentences.
  const lines = joinWrappedLines(normalised).split("\n");
  const { buckets, unclassifiedBullets } = bucketLines(lines);
  const warnings: string[] = [];

  const headLines = lines.slice(0, 12).map((line) => line.trim()).filter(Boolean);
  const title = detectTitle(headLines.length ? headLines : lines, normalised);
  /*
   * The warning has to match what actually happened.
   *
   * It used to read "Company name was not stated in the text provided" on every
   * failure — including listings that named their employer twice. That is not a
   * hedge, it is a false statement about the document the user just pasted, and
   * it sent people looking for a mistake in their own listing.
   *
   * Three outcomes, three sentences: we read it, we guessed it, or we could not
   * tell. Only the last one says nothing was found, and it says we could not
   * identify it rather than that it was absent.
   */
  const { company, confidence: companyConfidence } = detectCompany(
    headLines,
    normalised,
    sourceUrl,
    title,
  );
  if (companyConfidence === "unknown") {
    warnings.push(
      "We could not identify the employer from this text. Everything else was analysed normally.",
    );
  } else if (companyConfidence === "inferred") {
    warnings.push(
      `We read the employer as "${company}", but the listing does not state it outright — check the header if that looks wrong.`,
    );
  }

  const years = detectYears(normalised);
  const requirements = buildRequirements(buckets.required, buckets.preferred, normalised);

  const yearFigures = experienceYearFigures(normalised);
  if (yearFigures.length > 1 && years.min !== null) {
    warnings.push(
      `This ad gives more than one figure for experience (${yearFigures.map((n) => `${n}+`).join(" and ")} years). We scored against ${years.min}+, the first it states. Check which one the employer means.`,
    );
  }

  /*
   * Say so when bullets never reached a section.
   *
   * A requirements section under an unrecognised heading used to vanish without
   * trace — a teaching post lost Qualified Teacher Status and reported nothing.
   * The heading vocabulary is much wider now, but the guarantee cannot rest on
   * having anticipated every heading: if bullet points were found outside every
   * section we recognised, and they were not used as the fallback, the reader
   * is told rather than left with a quietly shorter list.
   */
  if (
    unclassifiedBullets.length > 0 &&
    (buckets.required.length > 0 || buckets.preferred.length > 0)
  ) {
    warnings.push(
      `${unclassifiedBullets.length} bulleted ${unclassifiedBullets.length === 1 ? "line was" : "lines were"} outside every section we recognised and ${unclassifiedBullets.length === 1 ? "was" : "were"} not scored.`,
    );
  }

  if (!buckets.required.length && !buckets.preferred.length) {
    warnings.push(
      "No explicit requirements section was found — skills were inferred from the full text and treated as preferred.",
    );
  }

  /*
   * Say when the listing was only partly read.
   *
   * The skill taxonomy is built from software vocabulary. Given a
   * risk-management posting it recognised two things out of a qualifications
   * section naming a dozen domain terms, tools and regulatory frameworks — and
   * then produced a score with no indication that most of the requirements were
   * invisible to it.
   *
   * A score built from two of twelve stated requirements is not wrong so much
   * as unfounded, and the reader has no way to tell the difference. Comparing
   * what was recognised against how many requirement lines the listing actually
   * has is a cheap, honest confidence signal.
   */
  const statedLines = [...buckets.required, ...buckets.preferred].filter(
    (line) => stripBullet(line).length > 15,
  ).length;

  if (statedLines >= 4 && requirements.length < Math.ceil(statedLines / 2)) {
    warnings.push(
      `Only ${requirements.length} of roughly ${statedLines} stated requirements were recognised. This listing uses vocabulary outside what the matcher currently covers, so the skills score is built on an incomplete picture — read it as a partial view rather than a verdict.`,
    );
  }

  const responsibilities = buckets.responsibilities
    .filter(isBullet)
    .map(stripBullet)
    .filter((line) => line.length > 8)
    .slice(0, 12);

  const educationMatch = normalised.match(
    /\b(bachelor(?:'s)?|master(?:'s)?|b\.?s\.?c?|m\.?s\.?c?|ph\.?d\.?|degree)\b[^.\n]{0,90}/i,
  );

  return {
    raw: normalised,
    sourceUrl,
    title,
    company,
    location: detectLocation(headLines.length ? headLines : lines, normalised),
    workMode: detectWorkMode(normalised),
    seniority: detectSeniority(title, normalised),
    minYears: years.min,
    maxYears: years.max,
    requirements,
    responsibilities: responsibilities.length
      ? responsibilities
      : buckets.none.filter(isBullet).map(stripBullet).slice(0, 8),
    education: educationMatch?.[0]?.trim() ?? null,
    ...detectIndustry(normalised, lines),
    compensation: normalised.match(COMPENSATION_RE)?.[0] ?? null,
    warnings,
  };
}
