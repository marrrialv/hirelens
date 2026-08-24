import { UNKNOWN_COMPANY } from "@/lib/types";
import type { JobRequirement, ParsedJob, Seniority } from "@/lib/types";
import { detectSkills } from "./taxonomy";
import {
  extractRequirements,
  requirementTokens,
  type ExtractedRequirement,
} from "./requirements";
import { joinWrappedLines } from "./lines";
import { INDUSTRY_HINTS } from "./industries";

/**
 * Structured job-listing extraction.
 *
 * Works on pasted text or on text fetched from a listing URL. Like the CV
 * parser, every requirement keeps the line it was found on so the results page
 * can quote the listing rather than paraphrase it.
 */

const REQUIRED_HEADINGS =
  /^(requirements|qualifications|what (you|we)('|’)?ll need|minimum qualifications|basic qualifications|you (should )?have|must have|about you|who you are)\b/i;

const PREFERRED_HEADINGS =
  /^(nice[- ]to[- ]have|preferred|bonus|plus(es)?|preferred qualifications|great to have|additionally)\b/i;

const RESPONSIBILITY_HEADINGS =
  /^(responsibilities|what you('|’)?ll do|the role|role overview|day to day|in this role|your impact|what you will do)\b/i;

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
  const hint = INDUSTRY_HINTS.find((entry) => entry.re.test(text));
  if (!hint) return { industry: null, industryEvidence: null };

  const line = lines
    .map((entry) => entry.trim())
    .find((entry) => entry.length > 20 && entry.length < 240 && hint.re.test(entry));

  return { industry: hint.label, industryEvidence: line ?? null };
}

function isBullet(line: string) {
  return /^\s*([•▪◦*\-–—]|\d+[.)])\s+/.test(line);
}

function stripBullet(line: string) {
  return line.replace(/^\s*([•▪◦*\-–—]|\d+[.)])\s+/, "").trim();
}

type Bucket = "none" | "required" | "preferred" | "responsibilities";

function bucketLines(lines: string[]) {
  const buckets: Record<Bucket, string[]> = {
    none: [],
    required: [],
    preferred: [],
    responsibilities: [],
  };

  let current: Bucket = "none";
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const heading = line.replace(/[:•\-–—]+$/, "").trim();
    const isHeading = heading.length <= 60 && !isBullet(line);

    if (isHeading && PREFERRED_HEADINGS.test(heading)) {
      current = "preferred";
      continue;
    }
    if (isHeading && REQUIRED_HEADINGS.test(heading)) {
      current = "required";
      continue;
    }
    if (isHeading && RESPONSIBILITY_HEADINGS.test(heading)) {
      current = "responsibilities";
      continue;
    }
    buckets[current].push(line);
  }
  return buckets;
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
  /\b(engineer|developer|designer|scientist|analyst|architect|researcher|manager|director|lead|head|chief|officer|president|counsel|attorney|lawyer|paralegal|accountant|controller|auditor|consultant|advisor|adviser|specialist|associate|assistant|coordinator|administrator|strategist|marketer|recruiter|nurse|physician|doctor|therapist|teacher|professor|editor|writer|producer|buyer|planner|technician|operator|representative|partner|intern|apprentice|clerk|agent|broker|underwriter|actuary|economist|statistician)\b/i;

/**
 * The title, taken from the vocabulary if possible and from position if not.
 *
 * A listing's first substantial line is its title far more often than not, so
 * that is a better fallback than giving up. It is guarded against the obvious
 * impostors — a location, a section heading, or a sentence.
 */
function detectTitle(lines: string[], text: string): string {
  const trimmed = lines.map((line) => line.trim()).filter(Boolean);

  const byVocabulary = trimmed.find(
    (line) => line.length > 4 && line.length < 80 && TITLE_WORDS.test(line),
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
    /\b(?:recruit|hiring|hire|seeking|looking (?:to recruit|for)|searching for)\s+(?:an?\s+)?([A-Z][A-Za-z]*(?:[\s/-][A-Za-z]+){0,4}?)\s+(?:to join|who|that|for|in|with)\b/,
  );
  if (inProse?.[1] && TITLE_WORDS.test(inProse[1])) {
    return stripCompanySuffix(inProse[1].trim());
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

function detectCompany(
  lines: string[],
  text: string,
  url: string | null,
  title: string,
): string {
  const labelled = text.match(/^(?:company|employer|organisation|organization)\s*[:\-–]\s*(.+)$/im);
  if (labelled) return labelled[1].trim();

  // "Staff Backend Engineer at Linear" names the employer unambiguously, so it
  // beats any positional guess.
  const fromTitle = companyFromTitleLine(lines);
  if (fromTitle) return fromTitle;

  /*
   * Employers that introduce themselves in prose.
   *
   * Some listings never put the name on its own line — it appears only as
   * "Acme seeks to hire individuals who…" and "…by Acme in its sole
   * discretion". The product reported "Company name was not stated in the text
   * provided" about a listing that names its employer twice.
   *
   * Bound to a self-referential verb so this reads the employer, not the first
   * capitalised word it finds.
   */
  const introduced = [
    ...text.matchAll(
      new RegExp(
        String.raw`\b(${COMPANY_TOKENS})\s+(?:seeks?|is (?:looking|seeking|hiring)|are (?:looking|seeking|hiring)|welcomes|offers|provides|is committed)\b`,
        "g",
      ),
    ),
  ]
    .map((match) => match[1].trim().replace(/[.,]$/, ""))
    // "The Firm is looking to recruit…" matches the same shape as "Acme seeks
    // to hire…", and appears first. A listing that calls itself "The
    // Firm" throughout still usually names itself once further down, so the
    // generic self-references are skipped rather than accepted.
    .find((name) => !GENERIC_EMPLOYER.test(name));
  if (introduced) return introduced;

  // Most listings lead with the title and put the company on its own short
  // line. Try that before scanning prose, which is far more error-prone.
  const standalone = lines
    .slice(0, 6)
    .map((line) => line.trim())
    .find(
      (line) =>
        line.length > 1 &&
        line.length <= 40 &&
        /^[A-Z0-9]/.test(line) &&
        !ROLE_WORDS.test(line) &&
        !TITLE_WORDS.test(line) &&
        !SECTION_HEADING.test(line) &&
        // Never hand back the line already taken as the title. A listing with
        // no employer named would otherwise show its own job title as the
        // company, which reads as a parsing failure because it is one.
        line.toLowerCase() !== title.toLowerCase() &&
        !looksLikeLocation(line) &&
        !/[.:;]$/.test(line) &&
        // A company name is a handful of words, not a sentence.
        line.split(/\s+/).length <= 5,
    );
  if (standalone && !GENERIC_EMPLOYER.test(standalone.replace(/[.,]$/, "").trim())) {
    return standalone.replace(/[.,]$/, "").trim();
  }

  // Fall back to "at <Company>" — bounded to capitalised tokens only.
  const atPattern = new RegExp(String.raw`\b(?:at|@)\s+(${COMPANY_TOKENS})`);
  for (const line of lines) {
    const match = line.trim().match(atPattern);
    if (match) return match[1].trim().replace(/[.,]$/, "");
  }

  if (url) {
    try {
      const host = new URL(url).hostname.replace(/^(www|jobs|boards|careers|apply)\./, "");
      const root = host.split(".")[0];
      if (root && root.length > 1) return root.charAt(0).toUpperCase() + root.slice(1);
    } catch {
      /* fall through */
    }
  }
  return UNKNOWN_COMPANY;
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
  const buckets = bucketLines(lines);
  const warnings: string[] = [];

  const headLines = lines.slice(0, 12).map((line) => line.trim()).filter(Boolean);
  const title = detectTitle(headLines.length ? headLines : lines, normalised);
  const company = detectCompany(headLines, normalised, sourceUrl, title);
  if (company === UNKNOWN_COMPANY) {
    warnings.push("Company name was not stated in the text provided.");
  }

  const years = detectYears(normalised);
  const requirements = buildRequirements(buckets.required, buckets.preferred, normalised);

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
