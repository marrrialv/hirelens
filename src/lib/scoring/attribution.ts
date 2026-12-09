/**
 * Whose work does a CV line describe, and is it finished?
 *
 * The matcher asked only whether a line carried a requirement's words. So
 * "Worked closely with the platform team, who migrated our services to
 * Kubernetes" proved hands-on Kubernetes, "working towards QTS" proved QTS,
 * and "Completed an online course in Apache Spark" proved Spark experience.
 * Each tells the reader they have something they do not — the one mistake the
 * X-Ray promises never to make.
 *
 * This reads the parts of a line that are *not* the candidate's own finished
 * work, and says how far the requirement's words sit inside them:
 *
 *   own          they did it: "Migrated 14 services to Kubernetes"
 *   contributed  they helped: "Helped the platform team migrate…",
 *                "Contributed to…", "Involved in…"
 *   team         a team they were in did it: "Part of the team that…",
 *                "Our team migrated…"
 *   exposure     they saw or studied it: "Shadowed…", "Exposure to…",
 *                "Completed an online course in…"
 *   in-progress  not finished: "working towards", "(expected 2027)",
 *                "provisional", "exam booked", "2024 – Present" (education)
 *   lapsed       finished once, no longer valid: "(expired 2023)"
 *   others       someone else did it: "…the platform team, who migrated…",
 *                "…drafted by the partners", "our agency ran…"
 *
 * The rules are phrase rules, so they are cautious in one direction only:
 * when a line is unclear about whose work it was, the requirement's words
 * fall into the weaker reading. A marker the rules do not know leaves the
 * line as it was.
 *
 * Written against tests/fixtures/attribution.ts (the practice set). The check
 * set in the same file and the held-out benchmarks were not used to write it.
 */

export type Involvement = "own" | "contributed" | "team" | "exposure" | "in-progress" | "lapsed" | "others";

/** Strongest first. A span of a weaker kind inside a stronger one wins. */
export const INVOLVEMENT_ORDER: Involvement[] = ["own", "contributed", "team", "exposure", "in-progress", "lapsed", "others"];
const RANK = new Map(INVOLVEMENT_ORDER.map((level, index) => [level, index]));

interface Span {
  start: number;
  end: number;
  level: Involvement;
}

export interface ReadOptions {
  /**
   * The line is an education entry, so a date range that runs to "Present"
   * or into a future year means the course is not finished. Never set for
   * job headings, where "2019 to Present" means the opposite.
   */
  education?: boolean;
}

/* ------------------------------------------------------------- Words --- */

const IRREGULAR_PAST = new Set([
  "ran", "led", "wrote", "built", "taught", "drove", "sold", "made", "held", "met", "spoke", "gave",
  "took", "chose", "grew", "drew", "won", "brought", "bought", "sought", "kept", "began", "oversaw",
  "undertook", "dealt", "spent", "sent", "did", "had", "was", "were", "got", "set", "put", "cut", "ran",
]);

const IRREGULAR_PARTICIPLE = new Set([
  "run", "led", "built", "written", "made", "done", "taken", "given", "held", "kept", "set", "overseen",
  "undertaken", "drawn", "driven", "grown", "sold", "taught", "won", "brought", "bought", "sent", "spent",
  "dealt", "put", "cut",
]);

/** A past-tense verb, as a CV bullet starts with one. */
function isPastVerb(word: string): boolean {
  const lower = word.toLowerCase();
  return (lower.length > 4 && /^[a-z]+ed$/.test(lower)) || IRREGULAR_PAST.has(lower);
}

function isParticiple(word: string): boolean {
  const lower = word.toLowerCase();
  return (lower.length > 4 && /^[a-z]+ed$/.test(lower)) || IRREGULAR_PARTICIPLE.has(lower);
}

/**
 * Verbs that make the thing they act on: whoever "built" or "ran" it owns it.
 * "Gathered requirements for dashboards built by the BI developers" — the
 * dashboards are theirs. "Services the cloud team deployed" — the services
 * may still be the candidate's, so "deployed" is not here.
 */
const AUTHORED = new Set([
  "built", "created", "designed", "wrote", "written", "drafted", "developed", "produced", "made", "ran",
  "run", "led", "managed", "owned", "maintained", "delivered", "prepared", "negotiated", "handled",
  "supplied", "provided", "launched", "implemented", "authored", "devised", "planned", "organised",
  "organized", "operated", "configured", "coded", "programmed", "engineered", "trained", "modelled",
  "modeled", "set",
]);

/**
 * Who else a CV names as doing work. Kept to people and groups: "the
 * deadline", "the board pack" and "the API" are not parties.
 */
const PARTY_HEAD =
  "team|teams|agency|agencies|consultants?|consultancy|contractors?|vendors?|suppliers?|providers?|partners?|associates?|department|colleagues?|managers?|directors?|leads?|supervisors?|engineers?|developers?|analysts?|scientists?|specialists?|staff|nurses?|doctors?|clinicians?|surgeons?|teachers?|accountants?|lawyers?|solicitors?|barristers?|counsel|recruiters?|designers?|architects?|auditors?|firm|squad|board|officers?|administrators?|seniors?|owners?|clients?|customers?";

const PARTY_DETERMINER = "the|our|my|their|his|her|its|a separate|another|an external|external|other|third[- ]party";

/**
 * People a support job serves. "Supported 20 patients" is the work itself;
 * "Supported the programme director" is help given to someone who did it.
 */
const RECIPIENTS =
  "customers?|clients?|patients?|pupils?|students?|learners?|users?|members?|residents?|famil(?:y|ies)|children|child|young people|people|adults?|callers?|guests?|visitors?|tenants?|service users?|individuals?|women|men|veterans?|survivors?|carers?|parents?|applicants?|candidates?|businesses|charities|schools?|communit(?:y|ies)|households?|travell?ers?|passengers?|shoppers?|owners?|employees?|clients'?";

/* ----------------------------------------------------------- Clauses --- */

/** Words that, after a comma, start a new clause rather than continue a list. */
const CLAUSE_WORDS = new Set([
  "who", "whose", "which", "while", "whilst", "whereas", "but", "then", "and", "so", "although", "though",
  "before", "after", "when", "as", "including", "plus", "where",
]);

const WORD_BOUNDARY = /\s(while|whilst|whereas|but|although|though|then)\s/gi;

/**
 * Where the clause that starts at `from` ends.
 *
 * Hard stops: ; : ( ) [ ] | a full stop, and a spaced dash. A comma stops it
 * only when the next word starts a new clause — "Kubernetes, Helm and Istio"
 * is one list, ", cutting deploy time by 60%" is a new clause. With
 * `andVerbEnds`, "and" followed by a past-tense verb stops it too: in
 * "Contributed to the redesign and led the migration", leading was theirs.
 * It does not for clauses whose subject is someone else: in "who migrated
 * the services and built the pipeline", "who" did both.
 */
function clauseEnd(line: string, from: number, andVerbEnds: boolean): number {
  let end = line.length;
  const hard = /[;:()[\]|]|\.(?=\s|$)|\s[–—-]\s|—/g;
  hard.lastIndex = from;
  const stop = hard.exec(line);
  if (stop) end = Math.min(end, stop.index);

  const comma = /,\s*([A-Za-z'’-]+)/g;
  comma.lastIndex = from;
  for (let match = comma.exec(line); match && match.index < end; match = comma.exec(line)) {
    const next = match[1].toLowerCase();
    if (CLAUSE_WORDS.has(next) || isPastVerb(next) || (next.length > 4 && next.endsWith("ing"))) {
      end = Math.min(end, match.index);
      break;
    }
  }

  WORD_BOUNDARY.lastIndex = from;
  const word = WORD_BOUNDARY.exec(line);
  if (word && word.index > from) end = Math.min(end, word.index);

  if (andVerbEnds) {
    const and = /\sand\s+([A-Za-z'’-]+)/g;
    and.lastIndex = from;
    for (let match = and.exec(line); match && match.index < end; match = and.exec(line)) {
      if (isPastVerb(match[1])) {
        end = Math.min(end, match.index);
        break;
      }
    }
  }
  return end;
}

/** Start of the clause that contains `at`: after the last boundary before it. */
function clauseStart(line: string, at: number): number {
  const before = line.slice(0, at);
  let start = 0;
  const hard = /[;:()[\]|]|\.(?=\s)|\s[–—-]\s|—|,/g;
  for (let match = hard.exec(before); match; match = hard.exec(before)) start = match.index + match[0].length;
  const words = /\s(while|whilst|whereas|but|although|though|then|and)\s/gi;
  for (let match = words.exec(before); match; match = words.exec(before)) start = Math.max(start, match.index + 1);
  return start;
}

/** Start of the sentence that contains `at`. */
function sentenceStart(line: string, at: number): number {
  const before = line.slice(0, at);
  let start = 0;
  const hard = /;|\.(?=\s)|\s(while|whilst|alongside)\s/gi;
  for (let match = hard.exec(before); match; match = hard.exec(before)) start = match.index + match[0].length;
  return start;
}

/**
 * Does this stretch contain a verb of the candidate's? A lower-case past
 * verb, or a past verb opening it. "CIPD Level 7 Advanced Diploma" has none
 * ("Advanced" is part of a name); "Taught Year 8 science" has one.
 */
function hasOwnVerb(text: string): boolean {
  const words = text.trim().split(/[\s,()]+/).filter(Boolean);
  return words.some((word, index) => (index === 0 || /^[a-z]/.test(word)) && isPastVerb(word.replace(/[^A-Za-z]/g, "")));
}

/**
 * Back over the noun phrase before `at`: "on [models] maintained by…",
 * "for [Tableau dashboards] built by…". Stops at a preposition (left out), a
 * determiner (kept), a past verb or the clause start (left out).
 */
const PREPOSITIONS = new Set([
  "on", "in", "at", "for", "to", "from", "with", "into", "onto", "of", "about", "across", "up", "over",
  "under", "through", "via", "by", "alongside", "behind", "around", "within", "between",
]);
const DETERMINERS = new Set(["the", "a", "an", "our", "their", "my", "his", "her", "its", "these", "those", "this", "that"]);

function nounPhraseStart(line: string, at: number): number {
  const floor = clauseStart(line, at);
  const words = [...line.slice(floor, at).matchAll(/[A-Za-z0-9£$€%&'’.+#/-]+/g)];
  let start = at;
  for (let index = words.length - 1, taken = 0; index >= 0 && taken < 5; index--, taken++) {
    const word = words[index][0];
    const lower = word.toLowerCase();
    const position = floor + (words[index].index ?? 0);
    if (PREPOSITIONS.has(lower) || CLAUSE_WORDS.has(lower)) break;
    if (index === 0 && (isPastVerb(word) || /^[A-Z]/.test(word))) break;
    if (isPastVerb(lower)) break;
    start = position;
    if (DETERMINERS.has(lower)) break;
  }
  return start;
}

/* ------------------------------------------------------------- Rules --- */

const MONTH = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|autumn|fall|winter";

/** Forward-only: the marker is the candidate's verb; what follows is its object. */
const CONTRIBUTED: RegExp[] = [
  /\b(?:contributed|contributing|contributes)\s+(?:to|towards)\b/gi,
  /\b(?:was\s+|were\s+)?involved\s+(?:in|with)\b/gi,
  /\b(?:participated|participating)\s+in\b/gi,
  /\btook\s+part\s+in\b/gi,
  /\b(?:collaborated|collaborating)\s+on\b/gi,
];

/** "Helped", "assisted", "supported" — unless the object is the people served. */
const HELPED = new RegExp(
  `\\b(?:helped|helping|assisted|assisting|supported|supporting)\\b(?!\\s+(?:[\\w£$%+.,'’-]+\\s+){0,3}?(?:${RECIPIENTS})\\b)`,
  "gi",
);

const TEAM: RegExp[] = [
  /\b(?:part|members?)\s+of\s+(?:the|a|an|our)\s+(?:[\w&/'’-]+\s+){0,3}?(?:team|group|squad|unit|crew|department|function|project|programme|program|taskforce|task force|committee|working group)\b/gi,
];

const EXPOSURE: RegExp[] = [
  /\b(?:gained|had|got|given)?\s*(?:some\s+|early\s+|initial\s+|broad\s+|first[- ]hand\s+)?exposure\s+to\b/gi,
  /\bexposed\s+to\b/gi,
  /\bfamiliar(?:ity)?\s+with\b/gi,
  /\b(?:basic|some|general)\s+(?:awareness|understanding|knowledge)\s+of\b/gi,
  /\bawareness\s+of\b/gi,
  /\bintroduct(?:ion|ory)\s+(?:to|course)\b/gi,
  /\b(?:shadowed|shadowing|observed|observing)\b/gi,
  /\b(?:sat|sitting)\s+in\s+on\b/gi,
  /\b(?:learned|learnt)\b/gi,
  /\b(?:currently|now)\s+learning\b/gi,
  /\b(?:keen\s+)?interest\s+in\b/gi,
  /\bpassion(?:ate)?\s+(?:for|about)\b/gi,
  /\b(?:attended|attending)\s+(?:[\w&+#./'’-]+\s+){0,5}?(?:training|course|courses|workshops?|webinars?|seminars?|conferences?|lectures?|talks?|sessions?|class(?:es)?|modules?|bootcamps?|meetups?|briefings?|inductions?|demos?)\b/gi,
  /\b(?:completed|took|taken|taking|finished|did|done|undertook|passed)\s+(?:a|an|the|my|some)?\s*(?:[\w&+#./'’-]+\s+){0,5}?(?:course|courses|training|workshop|bootcamp|module|modules|tutorials?|mooc|nanodegree|certificate|certification|specialisation|specialization|class)\b/gi,
];

/**
 * Not finished. Applied to the whole entry when nothing before the marker is
 * the candidate's own verb: "MSc Data Science, Leeds (expected 2027)" is one
 * unfinished thing, while in "Taught Year 8, working towards QTS" only QTS is.
 */
const IN_PROGRESS: RegExp[] = [
  /\bworking\s+towards?\b/gi,
  /\bstudying\s+(?:for|towards?)\b/gi,
  /\bcurrently\s+(?:studying|completing|undertaking|enrolled|pursuing|training|working\s+towards?)\b/gi,
  /\bin\s+progress\b/gi,
  /\(\s*ongoing\s*\)|,\s*ongoing\b(?=\s*[.)]?\s*$)/gi,
  /\bpursuing\b/gi,
  /\benrolled\s+(?:on|in|onto|at)\b/gi,
  /\b(?:level\s+\w+|phd|doctoral|degree|cfa|acca|cima|aca|cta)\s+candidate\b/gi,
  /\b(?:part|partly|partially|semi)[- ]?qualified\b/gi,
  /\b\d+\s+(?:of|out\s+of)\s+\d+\s+(?:exams?|papers?|modules?|units?|levels?)\b/gi,
  /\bawaiting\s+(?:results?|registration|accreditation|certification|award|confirmation|graduation)\b/gi,
  /\b(?:registration|application|award|accreditation|certification)\s+(?:pending|submitted)\b/gi,
  /\b(?:exams?|course|test|assessment)\s+(?:booked|scheduled|planned)\b/gi,
  /\bbooked\s+(?:on|onto)\s+(?:a|an|the)?\s*(?:course|exam|training)\b/gi,
  new RegExp(`\\b(?:expected|due|anticipated)\\s+(?:in\\s+)?(?:(?:${MONTH})\\s+)?(?:19|20)\\d\\d\\b`, "gi"),
  /\b(?:expected|anticipated)\s+(?:graduation|completion)\b/gi,
  /\bdue\s+to\s+(?:complete|finish|qualify|graduate|sit|be\s+awarded)\b/gi,
  /\b(?:applying|applied)\s+for\b/gi,
  /\b(?:intend|intending|plan|planning|aim|aiming)\s+to\s+(?:qualify|complete|sit|study|take|register)\b/gi,
  /\bprovisional\b/gi,
  /\b(?:first|second|third|final|1st|2nd|3rd)[- ]year\s+(?:student|undergraduate|trainee)\b/gi,
];

const LAPSED: RegExp[] = [
  /\b(?:expired|lapsed|revoked|suspended)\b/gi,
  /\b(?:out\s+of\s+date|no\s+longer\s+(?:valid|current|held)|not\s+renewed)\b/gi,
];

function each(patterns: RegExp[], line: string, visit: (match: RegExpExecArray) => void) {
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    for (let match = pattern.exec(line); match; match = pattern.exec(line)) {
      visit(match);
      if (match[0].length === 0) pattern.lastIndex++;
    }
  }
}

/** A date range in an education entry that has not ended yet. */
function unfinishedDates(line: string, year: number): RegExpExecArray | null {
  const open = /\b(?:19|20)\d\d\s*(?:[-–—]|to|until)\s*(?:present|current|now|ongoing|date|today)\b/i.exec(line);
  if (open) return open;
  const years = /\b(?:19|20)\d\d\b/g;
  for (let match = years.exec(line); match; match = years.exec(line)) {
    if (Number(match[0]) > year) return match;
  }
  return null;
}

function spansOf(line: string, options: ReadOptions): Span[] {
  const spans: Span[] = [];
  const add = (start: number, end: number, level: Involvement) => {
    if (end > start) spans.push({ start, end, level });
  };

  /* Someone else did it. */
  each([/\b(?:who|whose)\b/gi], line, (match) => add(match.index, clauseEnd(line, match.index, false), "others"));

  const partySubject = new RegExp(
    `\\b(${PARTY_DETERMINER})\\s+((?:[A-Za-z0-9&/'’.+-]+\\s+){0,3}?)(${PARTY_HEAD})\\s+([A-Za-z]+)`,
    "gi",
  );
  each([partySubject], line, (match) => {
    const [, determiner, modifiers, head, verb] = match;
    if (!isPastVerb(verb) && !/^(?:was|were|had|has|have|did|would|will)$/i.test(verb)) return;
    // "Our team migrated…" is a team the candidate was in; "the platform team
    // provisioned…" is someone else.
    const ownTeam = /^(?:team|squad|group)$/i.test(head) && !modifiers.trim() && /^(?:our|my|the)$/i.test(determiner);
    const end = clauseEnd(line, match.index, false);
    add(match.index, end, ownTeam ? "team" : "others");
    // "the financial model my manager built": the model is the manager's.
    if (!ownTeam && AUTHORED.has(verb.toLowerCase())) {
      const before = line.slice(0, match.index).replace(/\s+(?:that|which)\s*$/i, "");
      const lastWord = before.trim().split(/\s+/).pop() ?? "";
      if (lastWord && !PREPOSITIONS.has(lastWord.toLowerCase()) && !CLAUSE_WORDS.has(lastWord.toLowerCase()) && !/[,;:]$/.test(lastWord)) {
        add(nounPhraseStart(line, before.length), match.index, "others");
      }
    }
  });

  each([/\b(?:he|she|they)\s+([A-Za-z]+)/gi], line, (match) => {
    if (isPastVerb(match[1])) add(match.index, clauseEnd(line, match.index, false), "others");
  });

  const byParty = new RegExp(
    `\\b(?:(was|were|is|are|been|being|got)\\s+)?([A-Za-z]+)\\s+by\\s+(?:${PARTY_DETERMINER}|an?)?\\s*(?:[A-Za-z0-9&/'’.+-]+\\s+){0,3}?(?:${PARTY_HEAD}|colleagues|others|someone else)\\b`,
    "gi",
  );
  each([byParty], line, (match) => {
    const [, auxiliary, participle] = match;
    if (!isParticiple(participle)) return;
    const verbAt = match.index + (auxiliary ? match[0].indexOf(participle, auxiliary.length) : 0);
    const end = clauseEnd(line, verbAt, false);
    if (auxiliary) {
      // "The migration was led by the platform team": the whole clause.
      add(clauseStart(line, match.index), end, "others");
    } else {
      add(verbAt, end, "others");
      if (AUTHORED.has(participle.toLowerCase())) add(nounPhraseStart(line, verbAt), verbAt, "others");
    }
  });

  /* Not finished, or no longer valid. */
  const status = (patterns: RegExp[], level: Involvement) =>
    each(patterns, line, (match) => {
      const sentence = sentenceStart(line, match.index);
      const start = hasOwnVerb(line.slice(sentence, match.index)) ? clauseStart(line, match.index) : sentence;
      add(start, Math.max(clauseEnd(line, match.index, true), match.index + match[0].length), level);
    });
  status(IN_PROGRESS, "in-progress");
  status(LAPSED, "lapsed");
  if (options.education) {
    const dates = unfinishedDates(line, new Date().getFullYear());
    if (dates) add(0, line.length, "in-progress");
  }

  /* Seen or studied. */
  each(EXPOSURE, line, (match) => {
    const at = match.index + (match[0].length - match[0].trimStart().length);
    add(at, Math.max(clauseEnd(line, at, true), match.index + match[0].length), "exposure");
  });

  /* Helped, or a team they were in. */
  each([...CONTRIBUTED, HELPED], line, (match) =>
    add(match.index, Math.max(clauseEnd(line, match.index, true), match.index + match[0].length), "contributed"),
  );
  each(TEAM, line, (match) => add(match.index, clauseEnd(line, match.index, false), "team"));
  each([/\b(?:our|my|the)\s+team\s+([A-Za-z]+)/gi, /\bwe\s+([A-Za-z]+)/gi], line, (match) => {
    if (isPastVerb(match[1])) add(match.index, clauseEnd(line, match.index, false), "team");
  });

  return spans;
}

/* ------------------------------------------------------------ Reading --- */

const CACHE_CAP = 4000;
const cache = new Map<string, Span[]>();

function cachedSpans(line: string, options: ReadOptions): Span[] {
  const key = `${options.education ? "e" : "-"}${line}`;
  const known = cache.get(key);
  if (known) return known;
  const spans = spansOf(line, options);
  if (cache.size >= CACHE_CAP) cache.clear();
  cache.set(key, spans);
  return spans;
}

/** Placeholder for removed text: words that match nothing, so neighbours stay apart. */
const GAP = " zzgap zzgap zzgap ";

/**
 * The line with everything weaker than `level` taken out. At "own", only the
 * candidate's own finished work is left.
 */
export function maskTo(line: string, level: Involvement, options: ReadOptions = {}): string {
  const spans = cachedSpans(line, options);
  if (!spans.length) return line;
  const limit = RANK.get(level) ?? 0;
  const removed = new Array<boolean>(line.length).fill(false);
  for (const span of spans) {
    if ((RANK.get(span.level) ?? 0) <= limit) continue;
    for (let index = span.start; index < span.end; index++) removed[index] = true;
  }
  let out = "";
  let inGap = false;
  for (let index = 0; index < line.length; index++) {
    if (removed[index]) {
      if (!inGap) out += GAP;
      inGap = true;
    } else {
      out += line[index];
      inGap = false;
    }
  }
  return out;
}

/** Does any rule apply to this line at all? */
export function hasMarkers(line: string, options: ReadOptions = {}): boolean {
  return cachedSpans(line, options).length > 0;
}

/** The kinds of span this line contains. */
export function levelsIn(line: string, options: ReadOptions = {}): Set<Involvement> {
  return new Set(cachedSpans(line, options).map((span) => span.level));
}

/**
 * How directly a line shows a requirement: the strongest reading under which
 * `shows` still finds it, or null if it does not find it at all.
 */
export function involvementIn(
  line: string,
  shows: (text: string) => boolean,
  options: ReadOptions = {},
): Involvement | null {
  const spans = cachedSpans(line, options);
  if (!spans.length) return shows(line) ? "own" : null;
  const present = new Set(spans.map((span) => span.level));
  for (const level of INVOLVEMENT_ORDER) {
    if (level !== "own" && !present.has(level)) continue;
    if (shows(maskTo(line, level, options))) return level;
  }
  return null;
}

/** Contributed and team: shown, but never more than once-mentioned. */
export function isShared(level: Involvement): boolean {
  return level === "contributed" || level === "team";
}
