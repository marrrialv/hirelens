import type { RequirementImportance, SkillCategory } from "@/lib/types";
import { detectSkills } from "@/lib/parsing/taxonomy";

/**
 * Requirement extraction, without a vocabulary list.
 *
 * The original approach asked "which of the skills I know about appear in this
 * listing?" — which means a listing can only ever be understood to the extent
 * that someone already wrote its vocabulary down. Given a risk-management
 * posting naming a dozen domain terms, desktop tools and regulatory
 * frameworks, it recognised one of them, and then scored a candidate against
 * that one thing with a straight face.
 *
 * The failure is structural rather than a matter of coverage. Adding finance
 * terms would fix finance and leave law, medicine, marketing, teaching and
 * operations broken in exactly the same way, each waiting for someone to notice
 * and hand-write another list.
 *
 * So this module inverts the question: read the requirement bullets as
 * *sentences*, pull out the phrases a requirement is made of, and consult the
 * taxonomy only afterwards — to *normalise* a phrase we already found, never to
 * decide whether it counted. What the taxonomy recognises gets aliases and
 * adjacency. What it doesn't still becomes a real, scoreable requirement,
 * quoted in the listing's own words.
 *
 * The tradeoff is honest and deliberate: this extracts phrases, not concepts.
 * It cannot know that "Value-at-Risk" and "VaR modelling" are the same thing
 * the way the taxonomy knows Postgres is PostgreSQL. It compensates by matching
 * conservatively — see `requirementTokens` — because telling someone they have
 * a requirement covered when they don't is far worse than admitting uncertainty.
 */

export interface ExtractedRequirement {
  /** The phrase as the listing wrote it, used verbatim in the UI. */
  phrase: string;
  /** Match key: a taxonomy canonical when recognised, else `phrase:<slug>`. */
  canonical: string;
  /** Whether the taxonomy recognised this — controls alias/adjacency matching. */
  known: boolean;
  category: SkillCategory;
  /**
   * `hard` is a capability that a CV can evidence. `soft` is a disposition —
   * "highly motivated", "works well in a team". Both are genuinely in the
   * listing, so both are shown, but only `hard` is scored: no honest reading of
   * a CV establishes whether someone has sound judgment, and pretending
   * otherwise is precisely the generic output this product exists to avoid.
   */
  kind: "hard" | "soft";
  importance: RequirementImportance;
  /** Stemmed content tokens, for matching phrases the taxonomy doesn't know. */
  tokens: string[];
  /**
   * Token sets for each acceptable alternative, when the listing offered a
   * choice ("Tableau or PowerBI"). Satisfying any one satisfies the
   * requirement. A single-element array for ordinary requirements.
   */
  tokenGroups: string[][];
  /** The listing's elaboration of this requirement. See `JobRequirement.facets`. */
  facets?: string[];
  /**
   * Every taxonomy canonical that satisfies this requirement, when the listing
   * offered a choice. See `JobRequirement.alternativeCanonicals`.
   */
  alternativeCanonicals?: string[];
  /** The full bullet this came from — the quote shown as justification. */
  evidence: string;
}

/* ------------------------------------------------------------- Tokenising --- */

const STOPWORDS = new Set([
  "a", "an", "and", "or", "the", "of", "in", "on", "at", "to", "for", "with",
  "as", "by", "from", "into", "about", "such", "including", "include", "like",
  "e.g", "eg", "etc", "is", "are", "be", "been", "being", "have", "has", "had",
  "you", "your", "we", "our", "their", "its", "it", "this", "that", "these",
  "those", "will", "would", "can", "could", "should", "must", "may", "any",
  "all", "both", "other", "others", "more", "most", "some", "very", "strong",
  "good", "excellent", "solid", "deep", "great", "proven", "relevant", "prior",
  "related", "similar", "equivalent", "plus", "bonus", "preferred", "required",
  "ideally", "least", "minimum", "years", "year", "experience", "experienced",
  "knowledge", "understanding", "familiarity", "proficiency", "expertise",
  "ability", "skills", "skill", "background", "working", "hands", "on",
  /*
   * Qualifiers that describe a requirement without being part of it.
   *
   * These were counted as content, so they had to be found in the CV for a
   * requirement to match. "6+ years of **professional** backend engineering"
   * tokenised to [professional, backend, engineer]; a CV reading "Senior
   * Backend Engineer" for eleven years matched two of the three and was
   * reported as *"Adjacent experience only — you have adjacent experience, not
   * professional backend engineering"*, directly above the job title that
   * refutes it. The only token missing was an adjective.
   *
   * "qualified" is deliberately absent: "Qualified Teacher Status" and
   * "Qualified solicitor" are the requirement, not a description of one.
   */
  "professional", "valid", "current", "demonstrated", "demonstrable",
  "extensive", "practical", "advanced", "basic", "substantial", "significant",
  "thorough", "sound", "commercial", "recent", "direct", "genuine",
  "considerable", "previous", "exposure", "competency", "competence",
  "command", "fluency", "grasp", "track", "record", "able", "capable",
  "capability", "solid", "hands-on", "real",
  /*
   * How a tool is used, not what it is. "Experience using Salesforce" asks for
   * Salesforce; requiring the word "using" meant "Logged 80 calls a day in
   * Salesforce" did not count.
   */
  "using", "utilising", "utilizing", "leveraging",
]);

/**
 * Light suffix stripping so "modelling" matches "models" and "pipelines"
 * matches "pipeline". Order matters: an earlier version ran a single
 * `/(ing|ed|es|s)$/` and turned "pipelines" into "pipelin", which silently
 * broke the one comparison it existed to make.
 */
export function stemToken(word: string): string {
  let value = word;
  let stripped = false;
  if (value.length > 6 && value.endsWith("ling")) value = `${value.slice(0, -4)}l`;
  else if (value.length > 5 && /(?:ing|ed)$/.test(value)) {
    value = value.replace(/(?:ing|ed)$/, "");
    stripped = true;
  }
  if (value.endsWith("ies") && value.length > 4) return `${value.slice(0, -3)}y`;
  /*
   * "-sses" is the plural of a word ending in -ss: classes, processes,
   * addresses. Taking only the "es" and then collapsing the doubled letter
   * below turned "classes" into "clas" while "class" stayed "class", so a CV
   * that taught "a mixed-ability class" never met a listing's "classes".
   */
  if (value.endsWith("sses")) return value.slice(0, -2);
  if (value.endsWith("ss")) return value;
  if (value.endsWith("es") && value.length > 4) value = value.slice(0, -2);
  else if (value.endsWith("s") && value.length > 3) value = value.slice(0, -1);
  /*
   * A doubled consonant left by removing -ing/-ed is collapsed even in a short
   * word: "running" leaves "runn" and "planned" leaves "plann", and both must
   * meet "run" and "plan". Without the flag the length guard below kept them.
   */
  if (stripped && value.length >= 4 && /([b-df-hj-np-rtv-z])\1$/.test(value)) return value.slice(0, -1);
  /*
   * British spelling doubles the consonant before -ing/-ed: modelling,
   * labelled, travelling, cancelled. Stripping the suffix left "modell",
   * which never met the "model" that "data models" reduces to — so a listing
   * asking for data modelling was told a CV that built data models had no
   * evidence of it. Collapsing the doubled letter on both sides keeps the
   * comparison consistent, which is all a stem is for.
   */
  if (value.length > 4 && /([b-df-hj-np-tv-z])\1$/.test(value)) value = value.slice(0, -1);
  return value;
}

/**
 * Irregular past forms, mapped to the verb they belong to, so "ran" meets
 * "running" and "led" meets "leading". Words with a second, unrelated meaning
 * ("saw", "left", "rose", "fell", "found") are left out on purpose.
 */
const LEMMA: Record<string, string> = {
  ran: "run", led: "lead", wrote: "write", written: "write", built: "build",
  taught: "teach", drove: "drive", driven: "drive", sold: "sell", made: "make",
  held: "hold", met: "meet", spoke: "speak", spoken: "speak", gave: "give",
  given: "give", took: "take", taken: "take", chose: "choose", chosen: "choose",
  grew: "grow", grown: "grow", drew: "draw", drawn: "draw", won: "win",
  brought: "bring", bought: "buy", sought: "seek", kept: "keep", began: "begin",
  begun: "begin", oversaw: "oversee", overseen: "oversee", undertook: "undertake",
  undertaken: "undertake", understood: "understand", dealt: "deal", spent: "spend",
  sent: "send",
};

/** A word reduced the way both sides of every comparison reduce it. */
export function lemma(word: string): string {
  return stemToken(LEMMA[word] ?? word);
}

/**
 * Split a phrase that carries its own abbreviation into both names.
 *
 * "Qualified Teacher Status (QTS)" states one requirement under two names, and
 * a CV will use one or the other. Tokenising the whole string made *both*
 * mandatory, so a teacher whose CV read "Achieved Qualified Teacher Status in
 * 2017" failed on the missing "QTS" and was told the requirement was only
 * adjacently met.
 *
 * Returns the alternatives when there is a parenthetical, and a single entry
 * when there is not — the caller already knows how to treat several groups as
 * "any one of these satisfies it".
 */
export function abbreviationAlternatives(phrase: string): string[] {
  const match = phrase.match(/^(.+?)\s*\(([^)]{2,40})\)\s*$/);
  if (!match) return [phrase];

  const [, long, short] = match;
  // Only a genuine abbreviation, not a parenthetical clarification such as
  // "Kubernetes (in production)". Abbreviations are short and mostly capitals.
  const isAbbreviation = /^[A-Za-z0-9.\s/&-]{2,12}$/.test(short) && /[A-Z]/.test(short);
  if (!isAbbreviation) return [long.trim()];
  return [long.trim(), short.trim()];
}

/** Content tokens of a phrase, lowercased, de-punctuated, stemmed, deduped. */
export function requirementTokens(phrase: string): string[] {
  const words = phrase
    .toLowerCase()
    .replace(/[^a-z0-9+#./\- ]/g, " ")
    // Hyphenated technical terms ("value-at-risk") are one concept, but each
    // part is also a searchable word, so split rather than keeping them fused.
    .split(/[\s/\-]+/)
    .map((word) => word.replace(/^[.]+|[.]+$/g, ""))
    .filter((word) => word.length > 1 && !STOPWORDS.has(word));

  return [...new Set(words.map(lemma))];
}

/**
 * Words that say where or at what scale a skill is used, never which skill:
 * "containerised workloads", "Kubernetes in production environments". A
 * phrase that is a recognised skill plus only these is that skill.
 */
const SKILL_FILLER = new Set(
  ["workloads", "production", "environments", "systems", "services", "platforms", "tools", "tooling", "stack", "technologies", "infrastructure", "applications", "deployments", "solutions", "ecosystem", "experience", "hands-on", "deep", "strong", "solid", "proven", "knowledge"].flatMap(
    requirementTokens,
  ),
);

/* ------------------------------------------------------------- Extraction --- */

/**
 * Lead-ins that announce a requirement without being one. "Strong understanding
 * of X" is a requirement for X, not for "strong understanding".
 */
/**
 * The qualifier words that carry no requirement of their own.
 *
 * Separated out because the fix below turns on the difference between a word
 * that is decoration ("Strong") and a word that is the requirement ("barista").
 */
const QUALIFIER =
  String.raw`(?:strong|solid|deep|proven|demonstrated|excellent|good|basic|working|hands[\s-]?on|extensive|relevant|prior|previous|practical|advanced|thorough|sound|significant|substantial|professional|commercial|recent|considerable|genuine|real|direct|production|first[\s-]?hand)`;

/**
 * "<qualifier>* <subject>? <head noun> <preposition>" — the frame around a
 * requirement.
 *
 * ## The bug this capture group fixes
 *
 * The middle window used to be non-capturing and the whole match was deleted.
 * That window absorbs up to two arbitrary words, so whichever noun happened to
 * sit *before* the head noun was thrown away:
 *
 *   "Production experience with Kubernetes"      -> "Kubernetes"   (correct)
 *   "Kubernetes experience in production"        -> "production"   (wrong)
 *   "Previous barista experience in a speciality setting"
 *                                                -> "a speciality setting"
 *
 * The requirement in the last two is the word that was deleted. The parser was
 * quietly order-dependent: the same requirement, written the other way round,
 * produced a different and wrong answer — and a barista was scored against
 * "speciality setting" with no mention of coffee anywhere.
 *
 * Capturing the window lets the caller carry it as a requirement in its own
 * right, the same way the trailing-years rider already carries its subject.
 */
const LEAD_IN = new RegExp(
  String.raw`^(?:${QUALIFIER}\s+)*` +
    // Conjunctions are excluded so that "Strong analytical and quantitative
    // skills" isn't swallowed down to nothing — the words either side of an
    // "and" are the requirement.
    String.raw`((?:(?!and\b|or\b)\w+[\s-]+){0,2}?)` +
    String.raw`(?:understanding|knowledge|proficiency|proficient|experience|experienced|familiarity|familiar|expertise|exposure|background|competency|competence|command|fluency|fluent|grasp|track\s+record|skills?|ability|able|capable|capability)` +
    String.raw`\s+(?:of|in|with|to|for)\s+`,
  "i",
);

/** Is a stripped fragment worth keeping as a requirement of its own? */
function carriable(fragment: string): boolean {
  const value = fragment.trim().replace(/^(?:a|an|the)\s+/i, "");
  if (value.length < 3) return false;
  if (new RegExp(`^${QUALIFIER}$`, "i").test(value)) return false;
  if (EMPTY_FRAGMENT.test(value)) return false;
  if (STOPWORDS.has(value.toLowerCase())) return false;
  return true;
}

/**
 * A trailing "with 5+ years of litigation experience" rider on a prose clause.
 *
 * The subject is captured rather than discarded: "Admitted to practice law in
 * New York with 5+ years of litigation experience" states two requirements, and
 * deleting the rider to get at the first one silently threw away the second.
 * The year count itself is scored separately as `minYears`.
 */
const TRAILING_YEARS =
  /[,;]?\s*(?:with|and)?\s*\d+\+?\s*(?:[-–—]\s*\d+\s*)?years?(?:'|’s)?\s+(?:of\s+)?([\w\s-]{0,40}?)\s*(?:experience|background)\b(?:\s+(?:in|with|as|of)\s+([^.;]{2,60}))?.*$/i;

/** A leading "<Company> seeks candidates who …" frame around the real content. */
const LEADING_FRAME =
  /^.{0,80}?\b(?:seeks?|looking for|recruiting|hiring|wants?|requires?)\b.{0,40}?\b(?:who|that|with)\s+/i;

/** "4 to 6 years of relevant experience in …" — the years are scored elsewhere. */
const YEARS_LEAD_IN =
  /^\d+\s*(?:[-–—+]|to)?\s*\d*\+?\s*years?(?:'|’s)?\s+(?:of\s+)?(?:[\w-]+\s+){0,3}?(?:experience|background)\s+(?:in|with|as|of)\s+/i;

/** Trailing importance markers, once their signal has been read off the line. */
const TRAILING_MARKER =
  /[,;]?\s*(?:is\s+)?(?:a\s+)?(?:required|preferred|a\s+plus|a\s+bonus|a\s+strong\s+plus|desirable|an\s+advantage|an\s+asset|nice\s+to\s+have|essential|mandatory)\s*[.]?$/i;

/** Phrases that introduce an enumeration; what follows is a list of items. */
const ENUMERATION = /,?\s*\b(?:including|such\s+as|e\.g\.|eg\.|for\s+example|like|especially|particularly|namely|ranging\s+from)\s+/i;


/**
 * Fragments that are grammar rather than requirement. Rejected only when the
 * fragment is *entirely* one of these — "risk management techniques" survives,
 * the bare "techniques" left behind by splitting on "and" does not.
 */
const EMPTY_FRAGMENT =
  /^(?:a|an|the|or|and|other|others|more|etc|such|similar|equivalent|plus|bonus|advantage|asset|methods?|techniques?|tools?|technologies|technology|systems?|processes|practices?|principles?|concepts?|standards?|topics?|areas?|fields?|domains?|disciplines?|industries|industry|environments?|frameworks?|platforms?|languages?|applications?|solutions?|products?|services?|teams?|stakeholders?|others|related\s+\w+|\w+\s+discipline|\w+\s+field|its\s+equivalent)$/i;

/**
 * Lines that are legal or administrative furniture, not requirements.
 *
 * Every serious listing ends with an equal-opportunity statement, a "duties
 * described here are not exhaustive" disclaimer, and an accommodation notice.
 * They sit in the same bulleted prose as the qualifications, so phrase
 * extraction happily mined them — and a real posting produced requirements
 * called `age`, `ancestry`, `creed`, `disability`, `gender identity`,
 * `citizenship status`, `without notice` and `please contact Human Resources`,
 * every one scored as a gap the candidate had failed to evidence.
 *
 * That is worse than noise. Protected characteristics are precisely the things
 * an employer must *not* select on, so listing them as unmet requirements
 * inverts their meaning, and it buried the ten real requirements among twice as
 * many fabricated ones.
 *
 * Matching is at line level and deliberately broad: the cost of dropping one
 * genuine requirement that happens to sit in a legal paragraph is far lower
 * than the cost of scoring someone against their own protected characteristics.
 */
const BOILERPLATE_LINE = new RegExp(
  [
    // Equal opportunity and non-discrimination.
    String.raw`\bequal\s+(?:employment\s+)?opportunit`,
    String.raw`\bwithout\s+regard\s+to\b`,
    String.raw`\bprotected\s+(?:by\s+law|veteran|characteristic|class|categor)`,
    String.raw`\bqualified\s+applicants\s+will\s+receive`,
    String.raw`\baffirmative\s+action\b`,
    String.raw`\brace,\s*colou?r\b`,
    String.raw`\b(?:sexual\s+orientation|gender\s+identity|genetic\s+(?:information|predisposition)|marital\s+status|citizenship\s+status)\b`,
    /*
     * HR policy prose.
     *
     * "This policy applies to all terms and conditions of employment, including
     * but not limited to hiring, placement, promotion, termination, layoff,
     * recall, transfer, leaves of absence, compensation and training" is a
     * single line that produced twelve requirements — `compensation`,
     * `termination`, `layoff`, `recall`, `training` — each scored as something
     * the candidate had failed to evidence.
     *
     * "but not limited to" is the reliable tell. It occasionally introduces a
     * genuine list of tools, and dropping that costs one requirement; leaving it
     * in costs a dozen fabricated ones on every listing with an HR section.
     */
    String.raw`\bthis\s+policy\s+applies\b`,
    String.raw`\bdepending\s+on\s+the\s+position\b`,
    String.raw`\bgeographic\s+deliverables?\b`,
    /*
     * Application-form instructions.
     *
     * Pasting a listing from a careers portal drags in the form around it —
     * "When you have finished click Submit at the bottom of this form",
     * "Failure to provide this information may compromise the follow-up of your
     * application". These became requirements the candidate was scored against.
     */
    String.raw`\bclick\s+submit\b`,
    String.raw`\bsubmit\s+your\s+application\b`,
    String.raw`\bcomplete\s+the\s+form\b`,
    String.raw`\bbottom\s+of\s+this\s+form\b`,
    String.raw`\brecruiting\s+contact\b`,
    String.raw`\bfailure\s+to\s+provide\b`,
    String.raw`\bcase[\s-]by[\s-]case\s+basis\b`,
    String.raw`\byour\s+application\b`,
    String.raw`\bterms\s+and\s+conditions\s+of\s+employment\b`,
    String.raw`\bconditions\s+of\s+employment\b`,
    String.raw`\bbut\s+not\s+limited\s+to\b`,
    String.raw`\bleaves?\s+of\s+absence\b`,
    String.raw`\bsole\s+discretion\b`,
    // Scope disclaimers.
    String.raw`\bnot\s+exhaustive\b`,
    String.raw`\bwith\s+or\s+without\s+notice\b`,
    String.raw`\bsubject\s+to\s+change\b`,
    String.raw`\bduties\s+and\s+responsibilities\s+described\b`,
    String.raw`\bthis\s+(?:job\s+)?description\s+(?:is|does\s+not)\b`,
    String.raw`\bmay\s+be\s+(?:changed|assigned|required)\s+at\s+any\s+time\b`,
    /*
     * Compensation, benefits and logistics.
     *
     * "Compensation: Competitive, based on level and location" produced four
     * requirements — `Compensation`, `Competitive`, `based on level`,
     * `location` — and the candidate was scored as having evidenced none of
     * them. Nothing in a CV can evidence a salary band.
     *
     * These are written as whole phrases rather than bare nouns on purpose.
     * `\bcompensation\b` alone would drop a genuine requirement from a
     * compensation-analyst listing, and `\bbonus\b` would drop the extremely
     * common "Bonus: experience with Rust", which is a real preferred
     * requirement. Over-filtering is not the safe direction — it is the same
     * failure as under-filtering, just harder to notice.
     */
    // The bare section heading only. `^compensation\b` would also drop
    // "Compensation analysis for executive pay bands", which is a real
    // requirement on a compensation-analyst listing.
    String.raw`^compensation\s*[:–—-]?\s*$`,
    String.raw`\bbased\s+on\s+(?:level|location|experience)\b`,
    String.raw`\b(?:base\s+)?salary\s+(?:range|band)\b`,
    String.raw`\bcompensation\s+(?:range|band|package|is\s+competitive)\b`,
    String.raw`\bequity\s+(?:grant|package|refresh)\b`,
    String.raw`\b401\s*\(?k\)?\s*(?:match|plan)?\b`,
    String.raw`\bhealth\s+(?:insurance|care\s+coverage|and\s+dental)\b`,
    String.raw`\bpaid\s+(?:time\s+off|parental\s+leave)\b`,
    String.raw`\bbenefits\s+package\b`,
    String.raw`\bvisa\s+sponsorship\b`,
    // Accommodation, privacy and screening notices.
    String.raw`\breasonable\s+accommodation\b`,
    String.raw`\bcontact\s+human\s+resources\b`,
    String.raw`\bapplicant\s+privacy\b`,
    String.raw`\b(?:background\s+check|drug\s+screen|e-verify|at-will\s+employment)\b`,
  ].join("|"),
  "i",
);

/**
 * Lines that describe the job rather than the person.
 *
 * Listings state duties as gerunds — "Attending client meetings where you are
 * discussing Blackstone products and/or answering client questions",
 * "Marketing Blackstone funds to new or existing clients", "Structuring or
 * creating Blackstone funds/products". These are responsibilities, and the
 * parser already collects them separately.
 *
 * Mined for requirements they produced nonsense: the whole clause became one
 * "requirement", and splitting it produced orphans like `client questions`.
 * A candidate was then marked as failing to evidence "client questions", which
 * is not a skill anyone can put on a CV.
 *
 * Detection is on the opening word, because that is what actually distinguishes
 * the two shapes. A qualification names a thing ("Proficiency in MS Excel");
 * a responsibility names an activity ("Attending client meetings").
 */
const RESPONSIBILITY_LINE =
  /^(?:and\s+|or\s+)?(?:attending|marketing|structuring|supervising|managing|leading|drafting|monitoring|preparing|producing|reporting|liaising|coordinating|overseeing|reviewing|conducting|performing|executing|maintaining|developing|building|creating|designing|implementing|delivering|driving|supporting|assisting|participating|contributing|collaborating|partnering|engaging|advising|providing|ensuring|handling|processing|tracking|updating|documenting)\b/i;

/** Clause markers. A requirement names a thing; it does not make a statement. */
const IS_A_STATEMENT = /\b(?:is|are|was|were|may|will|would|can|could|should|must|shall)\s+(?:a|an|the|not|required|preferred|considered|an\s+asset)\b/i;

/** "IT languages", "technical skills" — a category label, not a requirement. */
const CATEGORY_LABEL =
  /^(?:it|i\.t\.|technical|business|professional|relevant|general|core|key|other|additional)\s+(?:languages?|skills?|tools?|systems?|knowledge|experience|abilities|competenc\w*)$/i;

/** Dispositions. Real requirements, but nothing in a CV can evidence them. */
const SOFT_TRAIT =
  /\b(?:motivated|comfortable|comfort\s+(?:with|in)|remote[\s-]first|team\s*player|works?\s+well|collaborat|communicat|interpersonal|attention\s+to\s+detail|detail[\s-]orient|self[\s-]start|proactive|passionate|enthusiastic|adaptab|flexib|organis|organiz|time\s+management|work\s+ethic|judgm?ent|excellence|integrity|curious|curiosity|willingness|eager|drive|ambitio|resilien|autonom|independent|pressure|fast[\s-]paced|dynamic\s+environment|multitask|prioriti[sz]|personable|positive\s+attitude|can[\s-]do|confident|on\s+time|to\s+deadlines?|wide\s+range\s+of\s+assignments|multi[\s-]?task|organi[sz]e\s+workload|problem\s+solve|written|verbal|analytical|quantitative\s+skills|work\s+collaboratively|appetite\s+for|commitment\s+to)\w*/i;
/**
 * Technical head nouns that override the soft-trait test.
 *
 * ## Why this is needed
 *
 * `SOFT_TRAIT` matches prefixes with a trailing `\w*`, and one of those
 * prefixes is `drive`. That makes **"event-driven architecture"** a personality
 * trait — and soft traits are excluded from scoring altogether, so the
 * requirement was parsed, counted in the listing's requirement list, and then
 * vanished before it reached a single row. It appeared nowhere on the page and
 * made every count disagree with every other.
 *
 * The same silent deletion applied to *test-driven development*,
 * *domain-driven design* and *data-driven* anything — a whole family of
 * ordinary technical requirements, in every industry that uses the word.
 *
 * The rule is asymmetric on purpose. Misreading a disposition as a hard
 * requirement shows the candidate something arguable; misreading a hard
 * requirement as a disposition **deletes it**. Visible and debatable beats
 * invisible, so any phrase carrying a technical head noun is treated as hard.
 */
const TECHNICAL_HEAD =
  /\b(?:architecture|design|development|engineering|programming|systems?|infrastructure|platform|pipeline|framework|protocol|database|api|service|deployment|testing|methodology|pattern|modell?ing|migration|integration|automation|security|network)\b/i;

/** A disposition, and not a technical requirement wearing one of its words. */
export function isSoftTrait(phrase: string): boolean {
  if (TECHNICAL_HEAD.test(phrase)) return false;
  return SOFT_TRAIT.test(phrase);
}

/*
 * The trailing `\w*` above is not cosmetic.
 *
 * These patterns are written as prefixes — `prioriti[sz]`, `collaborat`,
 * `communicat`, `adaptab`, `organis`, `motivat` — and the expression used to end
 * in `\b`. A word boundary cannot follow "prioritis" inside "prioritise",
 * because the next character is a letter, so *every* prefix pattern silently
 * failed to match the words it was written for. "prioritise" was classified as
 * a hard requirement and scored as a skill the candidate had failed to evidence.
 */

/**
 * Split an enumeration into its items.
 *
 * Commas do most of the work; " and "/" or " handles "Word and PowerPoint" and
 * "Apache Spark and distributed data processing", which carry two requirements
 * with no comma between them. The junk this produces — a stray "methods" from
 * "techniques and methods" — is caught by `EMPTY_FRAGMENT` rather than by
 * trying to be clever about which conjunctions join requirements.
 */
function splitItems(segment: string): { items: string[]; disjunctive: boolean } {
  /*
   * The conjunction branch comes first so it can absorb a preceding comma.
   * With the bare-comma branch leading, "Financial engineering, or a related
   * discipline" split on the comma alone, the "or" was never seen, and a list
   * of alternative degrees was read as a list of simultaneous requirements.
   */
  // The slash needs surrounding space to count as a separator: "AWS / GCP" is a
  // choice, but "A/B testing" is one thing, and splitting it produced a
  // requirement called "B testing".
  const parts = segment.split(/(\s*[,;]?\s+(?:and|or)\s+|\s*[,;]\s*|\s+\/\s+|\s*\|\s*)/i);
  const items: string[] = [];
  let sawOr = false;
  let sawAnd = false;

  for (let index = 0; index < parts.length; index += 2) {
    const item = parts[index]?.trim();
    if (item) items.push(item);
    const separator = parts[index + 1];
    if (separator && /\bor\b|\//i.test(separator)) sawOr = true;
    else if (separator && /\band\b/i.test(separator)) sawAnd = true;
  }

  /*
   * A list is a choice only when nothing in it is joined by "and".
   *
   * Reading the *last* conjunction was wrong: "building and operating batch and
   * streaming pipelines on AWS or GCP" ends in "or", but that "or" binds only
   * AWS and GCP — the rest of the list is conjunctive. Treating the whole line
   * as alternatives collapsed four separate requirements into one. Mixed lists
   * fall back to "all of these", which is the conservative reading: it can ask
   * the candidate for something the listing merely offered as an option, but it
   * never quietly waives a requirement that was actually mandatory.
   */
  return { items, disjunctive: sawOr && !sawAnd && items.length > 1 };
}

/** Strip leading connectives and trailing punctuation from a split fragment. */
function tidy(fragment: string): string {
  return fragment
    // Repeated: splitting "or a related discipline" leaves "a related
    // discipline", and a single anchored pass strips only the "or".
    //
    // The prepositions matter as much as the articles. "Strong system design
    // skills, particularly around consistency, idempotency and failure
    // handling" splits into items, and the first arrives as "around
    // consistency" — which was rendered as a requirement by that name and
    // scored as a gap. A listing asks for "consistency", never for "around
    // consistency", so the preposition belongs to the sentence and not to the
    // requirement.
    .replace(
      /^(?:(?:and|or|the|a|an|of|in|with|to|as|are|is|be|being|around|across|within|via|through|regarding|concerning|about|on|for|at|by|such\s+as|including|like)\s+)+/i,
      "",
    )
    .replace(/^(?:experience|knowledge|proficiency|understanding|familiarity)\s+(?:of|in|with)\s+/i, "")
    // "3+ years building production web applications": the years are read
    // as `minYears` elsewhere, and a requirement is not a duration.
    .replace(/^\d+\s*\+?\s*(?:[-–—]\s*\d+\s*)?years?(?:'|’s)?\s+(?:of\s+)?/i, "")
    // A leading duty verb is the sentence's, not the requirement's:
    // "building production web applications" asks for production web
    // applications.
    .replace(/^(?:building|developing|operating|running|delivering|maintaining|creating|implementing|managing|supporting|using|working\s+(?:with|on|in|across))\s+/i, "")
    .replace(/\s+(?:is|are|would\s+be)\s+(?:a\s+)?(?:plus|bonus|required|preferred|desirable)\s*$/i, "")
    .replace(/\s+experience$/i, "")
    .replace(/^[^\w(]+|[^\w)%+#]+$/g, "")
    .trim();
}

/**
 * Verbs that carry no requirement on their own. Splitting a compound like
 * "building and operating batch pipelines" on its "and" leaves a dangling
 * "building", which was being scored as a required skill the candidate lacked.
 *
 * Words that name a real capability — mentoring, designing, forecasting,
 * auditing — are deliberately absent: this list only holds verbs that say
 * nothing without their object.
 */
const GENERIC_ACTION =
  /^(?:build|operat|work|us|develop|manag|support|deliver|driv|ensur|maintain|creat|implement|handl|perform|execut|particip|contribut|assist|help|provid|conduct|lead|oversee|overse|coordinat|collaborat|engag|improv|streamlin|increas|reduc|optimi|enhanc|strengthen|promot)/i;

function isMeaningful(fragment: string): boolean {
  // The cap is generous because some requirements genuinely are a clause —
  // "Admitted to practice law in New York" has no shorter honest form, and
  // truncating it would be worse than carrying it whole.
  if (fragment.length < 2 || fragment.length > 90) return false;
  if (EMPTY_FRAGMENT.test(fragment)) return false;
  // "Big 4 is an asset" states something; it does not name a requirement.
  if (IS_A_STATEMENT.test(fragment)) return false;
  // "IT languages" is the heading for a list, not an item in it.
  if (CATEGORY_LABEL.test(fragment)) return false;
  // A phrase opening with a duty verb is a responsibility that survived a split.
  if (RESPONSIBILITY_LINE.test(fragment)) return false;

  // Must carry at least one content word once stopwords are removed.
  const tokens = requirementTokens(fragment);
  if (!tokens.length) return false;

  // A bare action verb, or a verb with a single trailing modifier, is the
  // wreckage of a split compound rather than a requirement in its own right.
  if (tokens.every((token) => GENERIC_ACTION.test(token))) return false;
  // "comfort reading" — from "comfort reading and writing Go" — is an ability
  // noun with its object cut off by the split. Without the object it names
  // nothing a CV could evidence.
  if (
    /^(?:comfort|comfortable|ability|able|willing|willingness|capable|capability|confidence|confident)\b/i.test(fragment) &&
    fragment.trim().split(/\s+/).length <= 3
  ) {
    return false;
  }
  const words = fragment.trim().split(/\s+/);
  if (words.length <= 2 && GENERIC_ACTION.test(stemToken(words[0].toLowerCase()))) return false;

  return true;
}

/**
 * Pull the requirement phrases out of one bullet.
 *
 * Exported for its own tests — this is the piece most likely to drift, and it
 * is much easier to check against real listing lines than through the full
 * analysis pipeline.
 */
export function phraseGroupsFromLine(line: string): string[][] {
  let working = line.trim().replace(TRAILING_MARKER, "").trim();
  working = working.replace(LEADING_FRAME, "").trim();

  /*
   * The leading form runs first. "4 to 6 years of relevant experience in the
   * financial services industry, such as …" is a *lead-in*, and letting the
   * trailing-rider pattern see it made it match from "6 years" and swallow the
   * entire enumeration that followed — the bullet's whole payload.
   */
  working = working.replace(YEARS_LEAD_IN, "").trim();

  const rider = working.match(TRAILING_YEARS);
  const carried: string[] = [];
  if (rider?.index !== undefined) {
    /*
     * Both sides of "experience" are carried.
     *
     * The pattern ends `.*$`, so everything after the rider was deleted — and
     * in "At least 2 years experience in an accounts payable role" the entire
     * requirement lives *after* the word "experience". The subject before it
     * was empty, the tail after it was discarded, and the bullet contributed
     * nothing at all. An accounts payable role was scored against Excel and
     * Sage alone.
     */
    for (const part of [rider[1], rider[2]]) {
      const subject = part?.trim();
      if (subject && carriable(subject)) carried.push(subject);
    }
    working = working.slice(0, rider.index).trim();
  }

  // The lead-in frame carries its subject too — see the note on LEAD_IN.
  const leadIn = working.match(LEAD_IN);
  if (leadIn) {
    const subject = leadIn[1]?.trim();
    if (subject && carriable(subject)) carried.push(subject);
    working = working.slice(leadIn[0].length).trim();
  }

  /*
   * An enumeration keeps its head as a requirement in its own right: "risk
   * management techniques, including Value-at-Risk" asks for both.
   *
   * Splitting has to repeat, because one bullet can carry two lists — "IT
   * languages like VBA, SQL, and experience with tools like Anaplan, Tableau"
   * introduces a second enumeration halfway through, and a single split left
   * "tools like Anaplan" glued together as one requirement.
   */
  /*
   * Sentence boundaries first.
   *
   * A bullet often carries two requirements in two sentences — "…including
   * Value-at-Risk and counterparty risk. Familiarity with regulatory
   * requirements for AIFs is a plus." Nothing split on the full stop, so both
   * arrived as one requirement whose label ran across the sentence break:
   * "counterparty risk. Familiarity with regulatory requirements for AIFs".
   * That label matches nothing in any CV, so it scored as a gap twice over.
   *
   * Decimals and abbreviations are protected by requiring a following capital.
   */
  const sentences = [working, ...carried].flatMap((part) =>
    // `\s*` rather than `\s+`: pasted listings lose the space after a full stop
    // often enough that "Big 4 is an asset.Strong understanding of risk" arrived
    // as a single requirement.
    part.split(/(?<=[a-z0-9)])\.\s*(?=[A-Z])/).map((piece) => piece.trim()).filter(Boolean),
  );

  let segments: string[] = sentences.length ? sentences : [working, ...carried];
  for (let depth = 0; depth < 4; depth += 1) {
    let split = false;
    const next: string[] = [];
    for (const segment of segments) {
      const enumeration = segment.match(ENUMERATION);
      if (enumeration?.index === undefined) {
        next.push(segment);
        continue;
      }
      split = true;
      const head = segment.slice(0, enumeration.index).trim();
      const tail = segment.slice(enumeration.index + enumeration[0].length).trim();
      if (head) next.push(head);
      if (tail) next.push(tail);
    }
    segments = next;
    if (!split) break;
  }

  const groups: string[][] = [];
  for (const segment of segments) {
    const { items, disjunctive } = splitItems(segment);
    const cleaned = items
      .map((item) => tidy(item.replace(LEAD_IN, "")))
      .filter(isMeaningful);
    if (!cleaned.length) continue;

    /*
     * "A, B, or C" is one requirement satisfied three ways; "A, B, and C" is
     * three requirements. Treating the first as the second is not a cosmetic
     * difference — a listing asking for a degree in "Finance, Economics,
     * Accounting, Financial engineering, or a related discipline" was producing
     * four separate required rows, all marked missing, so a candidate holding
     * one of those four degrees was penalised four times for it.
     */
    if (disjunctive) groups.push(cleaned);
    else for (const item of cleaned) groups.push([item]);
  }

  return groups;
}

/** Flat list of every phrase found, alternatives included. */
export function phrasesFromLine(line: string): string[] {
  return [...new Set(phraseGroupsFromLine(line).flat())];
}

function slug(phrase: string): string {
  return phrase
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

/**
 * Guess a category for a phrase the taxonomy doesn't know.
 *
 * Deliberately shallow. Category drives grouping in the UI, not scoring, so a
 * wrong guess is cosmetic — whereas inventing a confident-looking classification
 * for an unrecognised phrase would be the kind of fabrication this product is
 * supposed to refuse. Everything uncertain lands in `domain`, which reads as
 * "subject-matter requirement" and is true of anything that gets this far.
 */
function guessCategory(phrase: string): SkillCategory {
  if (/\b(?:excel|word|powerpoint|outlook|tableau|power\s*bi|powerbi|anaplan|sap|salesforce|jira|figma|bloomberg|sharepoint|visio)\b/i.test(phrase)) {
    return "tooling";
  }
  if (/\b(?:sql|vba|python|r|matlab|sas|scripting|macros?)\b/i.test(phrase)) return "language";
  if (/\b(?:modell?ing|analysis|analytics|reporting|forecasting|valuation|testing|research|data)\b/i.test(phrase)) {
    return "data";
  }
  return "domain";
}

/**
 * Build the requirement list for a listing.
 *
 * `requiredLines` and `preferredLines` are the bucketed requirement sections;
 * `fallbackText` is used only when neither section was found.
 */
export function extractRequirements(
  requiredLines: string[],
  preferredLines: string[],
  classifyImportance: (line: string, fallback: RequirementImportance) => RequirementImportance,
): ExtractedRequirement[] {
  const found = new Map<string, ExtractedRequirement>();

  const ingest = (lines: string[], fallback: RequirementImportance) => {
    for (const raw of lines) {
      const line = raw.trim();
      if (line.length < 3) continue;
      // Legal and administrative furniture is skipped whole — see BOILERPLATE_LINE.
      if (BOILERPLATE_LINE.test(line)) continue;
      // Duty descriptions belong to responsibilities, not requirements.
      if (RESPONSIBILITY_LINE.test(line)) continue;
      const importance = classifyImportance(line, fallback);

      /*
       * The taxonomy runs first, on the whole line, so anything it recognises
       * keeps its canonical key — and with it the alias and adjacency matching
       * that phrase comparison cannot do. Phrase extraction then fills in
       * everything the taxonomy stayed silent about.
       */
      const knownLines = new Set<string>();
      // Ordered as the listing wrote them, so an alternation is labelled
      // "Go or Rust" rather than whatever order the taxonomy map happened to
      // yield. The reader is checking this against the sentence they pasted.
      const detected = [...detectSkills(line).values()]
        .map((entry) => entry.skill)
        .sort((a, b) => {
          const ia = line.toLowerCase().indexOf(a.label.toLowerCase());
          const ib = line.toLowerCase().indexOf(b.label.toLowerCase());
          return (ia === -1 ? 1e6 : ia) - (ib === -1 ? 1e6 : ib);
        });

      /*
       * "Go or Rust" is one requirement, even when the taxonomy knows both.
       *
       * The disjunction rule lived only in the phrase-extraction path, so a
       * line naming two *recognised* skills bypassed it entirely and produced
       * two required rows. A candidate with eleven years of Go was marked as
       * missing a required Rust requirement they were never asked to meet — the
       * listing offered a choice and the parser turned it into an obligation.
       *
       * The same shape appears everywhere: "Java or Kotlin", "Tableau or Power
       * BI", "AWS, GCP or Azure". Detecting it here rather than listing the
       * pairs is what stops it recurring in the next industry.
       */
      /*
       * Does this line offer a choice at all?
       *
       * Split out from `alternation` because the two questions are different,
       * and conflating them was the bug. `alternation` asks whether the
       * taxonomy recognised *both* sides of the choice; this asks only whether
       * the sentence is a disjunction. A line can be a genuine choice with only
       * one side known — which is the common case, and the one that was
       * producing phantom requirements.
       */
      const isChoice = (text: string) =>
        /\bor\b/i.test(text) && !/\band\b/i.test(text.replace(/\b(?:and|&)\s+(?:a|an|the)?\s*$/i, ""));
      const disjunctive = isChoice(line);

      /*
       * The choice is read in its own clause.
       *
       * "Strong Go or Python, and comfort reading code in the other" offers Go
       * or Python, then adds something. The whole-line test saw the "and" and
       * produced two required rows, so a Go engineer was marked short on
       * Python. A clause after ", and" no longer undoes the choice before it —
       * but only the skills inside that clause are offered as alternatives:
       * "AWS or GCP, and Terraform" is still a choice of cloud, plus Terraform.
       */
      const choiceClause = line.split(/[,;]\s*(?:and|but|plus)\s+/i).find(isChoice);
      const choice = choiceClause
        ? detected.filter((skill) => detectSkills(choiceClause).has(skill.canonical))
        : [];
      const alternation = choice.length > 1;

      /*
       * Elaboration is a facet, not a requirement.
       *
       * "Extensive AWS experience: EKS, IAM, VPC networking, and cost
       * management" is one requirement — AWS — described in four parts. The
       * extractor read it as five, and a platform engineer who runs AWS for a
       * living was marked as missing "cost management", "IAM" and "VPC
       * networking", each a required row costing points. "Deep experience with
       * Kubernetes in production, including cluster upgrades and multi-tenancy"
       * did the same. On the evaluation corpus this was the single largest
       * source of both duplicated findings and under-scored senior candidates.
       *
       * The rule: find the requirement's head — the first thing the line names
       * — and the first elaboration marker after it. What follows the marker
       * belongs to the head:
       *
       *   - when the head is a taxonomy skill, anything after any marker
       *     (":", "including", "such as", "with", "particularly") is a facet;
       *   - when the head is a phrase, only *examples* ("such as", "e.g.",
       *     "like", "for example") are facets, and they widen the head so that
       *     any one of them proves it — "tooling such as Prometheus, Grafana"
       *     is met by Prometheus. "Including" after an unknown head keeps its
       *     items, because "risk management, including Value-at-Risk" really
       *     does ask for both.
       *
       * A generic head ("IT languages like VBA, SQL") never enters facet mode,
       * because the items *are* the requirements; `isMeaningful` rejects it
       * and the line falls through to the ordinary path. Alternations are
       * left alone too: "a cloud provider such as AWS, GCP or Azure" is already
       * one row satisfied three ways.
       */
      const lower = line.toLowerCase();
      const positionOf = (label: string) => lower.indexOf(label.toLowerCase());
      /*
       * A recognised skill may be on the line under an alias — "EKS" is
       * Kubernetes — so its position is wherever the label *or* an alias
       * appears. Without this an aliased skill after the marker was invisible
       * to the facet test and became a requirement of its own.
       */
      const skillAt = (skill: { label: string; aliases?: string[] }): number => {
        const candidates = [skill.label, ...(skill.aliases ?? [])];
        const hits = candidates.map(positionOf).filter((at) => at >= 0);
        return hits.length ? Math.min(...hits) : -1;
      };
      const groups = phraseGroupsFromLine(line);
      const firstPhrase = groups
        .flat()
        .map((phrase) => ({ phrase, at: positionOf(phrase) }))
        .filter((entry) => entry.at >= 0)
        .sort((a, b) => a.at - b.at)[0];
      const headSkill = detected
        .map((skill) => ({ skill, at: skillAt(skill) }))
        .filter((entry) => entry.at >= 0)
        .sort((a, b) => a.at - b.at)[0];
      const headKnownAt = headSkill?.at ?? -1;
      let headAt = -1;
      let headEnd = -1;
      let headKnown = false;
      /*
       * A known skill *inside* the first phrase is the head: "Extensive AWS
       * experience: EKS" is a phrase that contains AWS, and the phrase is the
       * frame around the skill, not a requirement in front of it.
       */
      const phraseContainsSkill =
        firstPhrase !== undefined &&
        headKnownAt >= firstPhrase.at &&
        headKnownAt < firstPhrase.at + firstPhrase.phrase.length;
      if (headKnownAt >= 0 && (!firstPhrase || headKnownAt <= firstPhrase.at || phraseContainsSkill)) {
        headAt = headKnownAt;
        const matched = [headSkill!.skill.label, ...(headSkill!.skill.aliases ?? [])]
          .filter((name) => positionOf(name) === headKnownAt)
          .sort((a, b) => b.length - a.length)[0];
        headEnd = headKnownAt + (matched?.length ?? headSkill!.skill.label.length);
        headKnown = true;
      } else if (firstPhrase) {
        headAt = firstPhrase.at;
        headEnd = firstPhrase.at + firstPhrase.phrase.length;
      }
      const ELABORATION =
        /:\s+|,?\s+\b(?:including|such\s+as|e\.?g\.|for\s+example|like|especially|particularly|namely)\s+|,\s+with\s+/gi;
      let facetFrom = -1;
      let facetTo = line.length;
      let exemplify = false;
      if (headAt >= 0 && !alternation) {
        for (const marker of line.matchAll(ELABORATION)) {
          const at = marker.index ?? -1;
          if (at < headEnd) continue;
          /*
           * The marker has to belong to the head's own clause. "IT languages
           * like VBA, SQL, and experience with tools like Anaplan, Tableau"
           * carries two lists; the second "like" elaborates "tools", not VBA,
           * and the "and" between them says so.
           */
          if (/\band\b|;/i.test(line.slice(headEnd, at))) break;
          facetFrom = at + marker[0].length;
          exemplify = /such\s+as|e\.?g\.|for\s+example|like/i.test(marker[0]);
          break;
        }
      }
      const facetMode = facetFrom >= 0 && (headKnown || exemplify);
      if (facetMode && !headKnown) {
        /*
         * After a phrase head, only the examples are facets. A later
         * "including" opens a list of things the listing asks for in their own
         * right — "relational databases such as PostgreSQL, including schema
         * design and query performance" — so the facet zone ends there.
         */
        const next = line
          .slice(facetFrom)
          .match(/,?\s+\b(?:including|especially|particularly|namely)\s+/i);
        if (next?.index !== undefined) facetTo = facetFrom + next.index;
      }
      const inFacetZone = (at: number) => facetMode && at >= facetFrom && at < facetTo;
      const isFacet = (label: string) => inFacetZone(positionOf(label));
      const isFacetSkill = (skill: { label: string; aliases?: string[] }) => inFacetZone(skillAt(skill));
      const facets: string[] = [];
      let headKey: string | null = headKnown && headSkill ? headSkill.skill.canonical : null;

      if (alternation) {
        // One row, satisfied by any of the alternatives. The first is the label
        // because the listing named it first.
        const primary = choice[0];
        for (const skill of choice) knownLines.add(skill.label.toLowerCase());
        const existing = found.get(primary.canonical);
        if (!existing || (existing.importance !== "required" && importance === "required")) {
          found.set(primary.canonical, {
            phrase: choice.map((skill) => skill.label).join(" or "),
            canonical: primary.canonical,
            known: true,
            category: primary.category,
            kind: "hard",
            importance,
            tokens: requirementTokens(primary.label),
            tokenGroups: choice.map((skill) => requirementTokens(skill.label)),
            alternativeCanonicals: choice.map((skill) => skill.canonical),
            evidence: line.slice(0, 240),
          });
        }
      }
      {
        // Every skill outside the choice is a requirement of its own.
        for (const skill of detected) {
          if (choice.includes(skill) && alternation) continue;
          knownLines.add(skill.label.toLowerCase());
          if (isFacetSkill(skill)) {
            facets.push(skill.label);
            continue;
          }
          const existing = found.get(skill.canonical);
          if (existing && (existing.importance === "required" || importance === "preferred")) {
            continue;
          }
          found.set(skill.canonical, {
            phrase: skill.label,
            canonical: skill.canonical,
            known: true,
            category: skill.category,
            kind: "hard",
            importance,
            tokens: requirementTokens(skill.label),
            tokenGroups: [requirementTokens(skill.label)],
            evidence: line.slice(0, 240),
          });
        }
      }

      /*
       * A recognised skill plus words that add nothing is that skill.
       *
       * "Deep production experience with Kubernetes and containerised
       * workloads" named Containers, and "containerised workloads" then went on
       * to become a second row because it is not the skill's name verbatim —
       * the same requirement, asked twice, failed twice. Only filler is
       * absorbed: "mentoring junior engineers" says more than Mentorship, and
       * keeps its own row so the mentoring concept can read it.
       */
      const claimedBySkill = (phrase: string) => {
        const hits = [...detectSkills(phrase).values()].filter(({ skill }) =>
          detected.some((known) => known.canonical === skill.canonical),
        );
        if (!hits.length) return false;
        const named = new Set(hits.flatMap(({ skill }) => [skill.label, ...skill.aliases].flatMap(requirementTokens)));
        return requirementTokens(phrase).every((token) => named.has(token) || SKILL_FILLER.has(token));
      };

      for (const group of groups) {
        // Don't list a phrase the taxonomy already claimed under its own name.
        // "…and comfort reading code in the other" qualifies the choice; it
        // names nothing a CV could show on its own.
        const refersBack = (phrase: string) => alternation && /\bthe (?:other|latter|former)\b/i.test(phrase);
        const unclaimed = group.filter(
          (phrase) => !knownLines.has(phrase.toLowerCase()) && !claimedBySkill(phrase) && !refersBack(phrase),
        );
        if (!unclaimed.length) continue;

        // Elaboration phrases are recorded on the head and go no further.
        const facetPhrases = unclaimed.filter((phrase) => isFacet(phrase));
        facets.push(...facetPhrases);
        const alternatives = unclaimed.filter((phrase) => !isFacet(phrase));
        if (!alternatives.length) continue;

        /*
         * A parenthetical abbreviation widens the alternatives rather than
         * adding tokens — see `abbreviationAlternatives`. Either name proves
         * the requirement; requiring both proves nothing except that the CV
         * used the same wording as the listing.
         */
        const tokenGroups = alternatives
          .flatMap(abbreviationAlternatives)
          .map(requirementTokens)
          .filter((set) => set.length);
        if (!tokenGroups.length) continue;

        /*
         * "Tableau or PowerBI" reads as one requirement, and says so.
         *
         * The join is capped because each alternative passes the 90-character
         * check on its own while the joined label has no limit of its own: a
         * long comma-separated legal sentence produced a single 250-character
         * "requirement" that filled the width of the page. A choice between
         * more than four things is also not a requirement anyone screens on.
         */
        /*
         * The other side of an "or" is an alternative, not a second obligation.
         *
         * "Strong experience with Python **or** a comparable backend language"
         * names one thing the taxonomy knows and one it does not. The
         * alternation branch above only fires when *both* sides are recognised,
         * so this line fell through: Python was emitted correctly, and then
         * "a comparable backend language" was emitted again here as its own
         * required requirement — which the candidate then failed, for having
         * Python.
         *
         * Measured on the example listing this happened three times, all of
         * them required, all of them scored as absent for a candidate who has
         * the primary skill:
         *
         *   "Python or a comparable backend language"        → Python ✓
         *   "AWS or a comparable cloud provider"             → AWS ✓
         *   "Kafka or comparable event streaming systems"    → Kafka ✓
         *
         * Six points of required requirements, failed for meeting them. So
         * where the line is a disjunction and the taxonomy claimed something on
         * it, the phrase widens that requirement's token groups instead of
         * becoming a new one — which is exactly what `tokenGroups` is for, and
         * what the two-known-skills path already did.
         */
        if (disjunctive && detected.length) {
          const primary = found.get(detected[0].canonical);
          if (primary) {
            primary.tokenGroups = [...primary.tokenGroups, ...tokenGroups];
            continue;
          }
        }

        /*
         * A requirement is satisfied by the example the listing gives for it.
         *
         * "Experience with **relational databases such as PostgreSQL**,
         * including schema design and query performance" states a category and
         * then names an instance of it. A candidate whose CV evidences
         * PostgreSQL has met that requirement — but the phrase extractor
         * produced "relational databases" as its own row with only its own
         * words as tokens, so PostgreSQL did not satisfy it and the candidate
         * failed a required requirement for having exactly the thing the
         * listing offered as proof. Six points, on the example listing.
         *
         * This is the same error as the disjunction above wearing a different
         * connective, and the same remedy: widen the phrase's token groups with
         * the example's, so either wording proves it.
         *
         * The check is positional — phrase, then connective, then skill, in
         * that order — so it cannot fire on "schema design and query
         * performance" later in the same sentence, which really are separate
         * requirements rather than examples of anything.
         */
        const EXEMPLIFIES = /\b(?:such as|including|like|e\.?g\.?|especially)\b/i;
        const lower = line.toLowerCase();
        for (const skill of detected) {
          const skillAt = lower.indexOf(skill.label.toLowerCase());
          if (skillAt === -1) continue;
          const widens = alternatives.some((phrase) => {
            const phraseAt = lower.indexOf(phrase.toLowerCase());
            if (phraseAt === -1 || phraseAt >= skillAt) return false;
            const between = line.slice(phraseAt + phrase.length, skillAt);
            return EXEMPLIFIES.test(between);
          });
          if (widens) tokenGroups.push(requirementTokens(skill.label));
        }

        if (alternatives.length > 4) continue;
        const phrase =
          alternatives.length > 1
            ? `${alternatives.slice(0, -1).join(", ")} or ${alternatives[alternatives.length - 1]}`
            : alternatives[0];
        if (phrase.length > 90) continue;

        const key = `phrase:${slug(phrase)}`;
        if (key === "phrase:") continue;
        if (!headKnown && headKey === null && positionOf(alternatives[0]) === headAt) headKey = key;

        const existing = found.get(key);
        if (existing && (existing.importance === "required" || importance === "preferred")) {
          continue;
        }

        found.set(key, {
          phrase,
          canonical: key,
          known: false,
          category: guessCategory(phrase),
          kind: alternatives.every(isSoftTrait) ? "soft" : "hard",
          importance,
          tokens: tokenGroups[0],
          tokenGroups,
          evidence: line.slice(0, 240),
        });
      }

      if (facets.length && headKey) {
        const head = found.get(headKey);
        if (head) {
          const unique = [...new Set([...(head.facets ?? []), ...facets])];
          head.facets = unique;
          if (!head.known) {
            // Any example proves the head: the facets' words are added as
            // alternative token groups, the same widening the taxonomy path
            // already did for a recognised example.
            const extra = facets
              .flatMap(abbreviationAlternatives)
              .map(requirementTokens)
              .filter((set) => set.length);
            head.tokenGroups = [...head.tokenGroups, ...extra];
          }
        }
      }
    }
  };

  ingest(requiredLines, "required");
  ingest(preferredLines, "preferred");

  /*
   * A phrase wholly contained in a longer one is the same requirement stated
   * twice — "Value-at-Risk" alongside "Value-at-Risk modelling". Keep the
   * longer, more specific wording and drop the subset, so the reader isn't
   * asked to satisfy the same thing twice and the score isn't double-counted.
   */
  const all = [...found.values()];
  const kept = all.filter((candidate) => {
    if (candidate.known) return true;

    /*
     * A phrase containing a requirement the taxonomy already recognised is that
     * same requirement in longer words — "Apache Spark" beside "Spark",
     * "Strong SQL" beside "SQL". The taxonomy entry is the one to keep, because
     * only it carries aliases and adjacency; the phrase would otherwise make
     * the candidate answer for one skill twice and score it twice.
     */
    const coveredByTaxonomy = candidate.tokenGroups.every((group) =>
      all.some(
        (other) =>
          other.known &&
          other.tokens.length > 0 &&
          other.tokens.every((token) => group.includes(token)),
      ),
    );
    if (coveredByTaxonomy) return false;

    return !all.some((other) => {
      if (other === candidate || other.tokens.length <= candidate.tokens.length) return false;
      return candidate.tokens.every((token) => other.tokens.includes(token));
    });
  });

  return kept.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "hard" ? -1 : 1;
    if (a.importance !== b.importance) return a.importance === "required" ? -1 : 1;
    return a.phrase.localeCompare(b.phrase);
  });
}
