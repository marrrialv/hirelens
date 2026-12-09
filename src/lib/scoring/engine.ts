import type {
  CohortPoint,
  CvEducation,
  DimensionKey,
  DimensionScore,
  EvidenceRef,
  Improvement,
  JobRequirement,
  MatchStrength,
  ParsedCv,
  ParsedJob,
  Positioning,
  RequirementImportance,
  ScoreContribution,
  SkillMatchRow,
} from "@/lib/types";
import { SENIORITY_RANK } from "@/lib/types";
import { getSkill, mentionsSkill } from "@/lib/parsing/taxonomy";
import { abbreviationAlternatives, lemma, requirementTokens, stemToken } from "@/lib/parsing/requirements";
import { conceptsIn, containsPhrase, lineShows, phraseTokens, type Concept } from "@/lib/parsing/concepts";
import { clamp, seededRandom } from "@/lib/utils";
import { INVOLVEMENT_ORDER, involvementIn, isShared, levelsIn, maskTo, type Involvement } from "./attribution";
import {
  DIMENSIONS,
  IMPORTANCE_WEIGHT,
  MATCH_CREDIT,
  WEIGHTS,
  bandFor,
  percentileFor,
  isCredential,
} from "./weights";

/**
 * The scoring engine.
 *
 * Everything here is deterministic and explainable: the same CV and listing
 * always produce the same number, and every dimension carries the sentences
 * that justify it. No model call is involved in producing the score.
 */

export interface ScoreBreakdown {
  score: number;
  dimensions: DimensionScore[];
  skillRows: SkillMatchRow[];
  strengths: string[];
  gaps: string[];
}

/**
 * A skills-section line is a list — a claim, not proof.
 *
 * Recognised by its commas, and — since a short list has few — by where it
 * came from: a line the parser read from the skills section is a list
 * whatever its length. "Go, PostgreSQL, Docker" has two commas and was
 * quoted as proof that a role showed PostgreSQL.
 */
function looksLikeSkillsList(line: string, cv?: ParsedCv) {
  const commas = (line.match(/[,•|]/g) ?? []).length;
  if (commas >= 3 && line.length < 400) return true;
  if (!cv?.skillLines?.length) return false;
  const flat = (value: string) => value.replace(/^\s*([•▪◦*\-–—]|\d+[.)])\s+/, "").replace(/\s+/g, " ").trim().toLowerCase();
  const needle = flat(line);
  return cv.skillLines.some((entry) => flat(entry) === needle);
}

/* ------------------------------------------------------------ Locators --- */

/**
 * Finding a CV line again.
 *
 * Recommendations are only actionable if the candidate can locate the line
 * being talked about. "Add a metric to your experience" is useless; "bullet 3
 * of Backend Engineer, Acme" is a place they can put their cursor. This walks
 * the parsed roles to turn a verbatim line back into a human address.
 */
function locateInCv(cv: ParsedCv, line: string): string {
  const needle = line.trim();
  for (const role of cv.roles) {
    const index = role.bullets.findIndex((bullet) => bullet.trim() === needle);
    if (index >= 0) {
      return `${role.title}, ${role.company} · bullet ${index + 1}`;
    }
  }
  for (const project of cv.projects) {
    if (project.description.includes(needle) || needle.includes(project.description)) {
      return `Projects · ${project.name}`;
    }
  }
  if (looksLikeSkillsList(needle, cv)) return "Skills section";
  return "Your CV";
}

function cvRef(cv: ParsedCv, line: string): EvidenceRef {
  return { source: "cv", quote: line.trim(), locator: locateInCv(cv, line) };
}

/** The same line cited twice — once alone, once inside its role — is one citation. */
function dedupeRefs(refs: EvidenceRef[]): EvidenceRef[] {
  const seen = new Set<string>();
  return refs.filter((ref) => {
    const key = ref.quote.replace(/\s+/g, " ").toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function listingRef(quote: string, importance: RequirementImportance): EvidenceRef {
  return {
    source: "listing",
    quote: quote.trim(),
    locator: importance === "required" ? "Requirements" : "Preferred",
  };
}

/**
 * Evidence strength on a 0–10 scale.
 *
 * Deliberately coarse. It exists so a candidate can see that clarifying a line
 * they already wrote moves them from 4 to 8 without inventing anything — the
 * single most valuable thing this product can tell someone.
 */
const STRENGTH_NOW: Record<MatchStrength, number> = {
  strong: 9,
  partial: 6,
  "needs-evidence": 4,
  weak: 3,
  missing: 0,
};

/**
 * What the same row could reach *truthfully* — by relocating or expanding
 * evidence the candidate already has. A missing skill stays at 0: there is no
 * honest wording change that creates experience.
 */
const STRENGTH_POTENTIAL: Record<MatchStrength, number> = {
  strong: 9,
  partial: 8,
  "needs-evidence": 8,
  weak: 5,
  missing: 0,
};

export interface MatchResult {
  strength: MatchStrength;
  /** Collapsed-row summary. */
  evidence: string;
  /** Verbatim CV lines that demonstrate the skill. */
  proof: EvidenceRef[];
  /** Adjacent experience that partially counts. */
  related: EvidenceRef[];
  /** Replaces the plain verdict when the strength alone would mislead. */
  assessment?: string;
  /**
   * Whose work the evidence describes, when it is not plainly the
   * candidate's own finished work (see ./attribution).
   */
  involvement?: Exclude<Involvement, "own">;
}

/**
 * How a row reads when its line is not plainly the candidate's own finished
 * work. `lead` opens the row's one-line summary, before the CV's own words.
 */
const INVOLVEMENT_TEXT: Record<Exclude<Involvement, "own">, { assessment: string; lead: string }> = {
  contributed: { assessment: "You helped with it", lead: "You helped" },
  team: { assessment: "Your team did it", lead: "Your team did it" },
  exposure: { assessment: "Seen or studied, not done", lead: "Seen or studied, not done" },
  "in-progress": { assessment: "Not finished yet", lead: "Not finished yet" },
  lapsed: { assessment: "Expired", lead: "Expired" },
  others: { assessment: "Someone else did it", lead: "Someone else did it" },
};

/** The most creditable of a set of levels. */
function strongestLevel(levels: Involvement[]): Involvement {
  return [...levels].sort((a, b) => INVOLVEMENT_ORDER.indexOf(a) - INVOLVEMENT_ORDER.indexOf(b))[0];
}

/**
 * A row shown only through help or team work: shown, never more than once.
 * The reader cannot tell which part was the candidate's.
 */
function sharedResult(level: Involvement, proof: EvidenceRef[]): MatchResult {
  const kind = level === "team" ? "team" : "contributed";
  return {
    strength: "partial",
    evidence: `${INVOLVEMENT_TEXT[kind].lead}: “${truncate(proof[0]?.quote ?? "", 100)}”`,
    proof: proof.slice(0, 3),
    related: [],
    assessment: INVOLVEMENT_TEXT[kind].assessment,
    involvement: kind,
  };
}

/**
 * A row whose only lines are someone else's work, exposure, or a
 * qualification not finished or no longer valid. Never shown: the line is
 * quoted as related, so the reader sees what was read and why it does not
 * count.
 */
function notOwnResult(level: Involvement, line: EvidenceRef, strength: MatchStrength = "weak"): MatchResult {
  const kind = (level === "own" ? "others" : level) as Exclude<Involvement, "own">;
  return {
    strength,
    evidence: `${INVOLVEMENT_TEXT[kind].lead}: “${truncate(line.quote, 100)}”`,
    proof: [],
    related: [line],
    assessment: INVOLVEMENT_TEXT[kind].assessment,
    involvement: kind,
  };
}

/**
 * Every line of a CV that could evidence something, with its origin.
 *
 * Role bullets carry the weight — a claim demonstrated inside a dated role is
 * worth more than the same word sitting in a skills list, and the distinction
 * is what separates "strong" from "claimed, not demonstrated" below.
 */
/**
 * A unit of CV text the phrase matcher searches.
 *
 * `line` is what is matched. `parts` are the verbatim lines it was assembled
 * from, each with where it sits — because a unit can be a role's title and
 * company, or a whole role concatenated, and neither of those is a line the
 * candidate wrote. Matching against the assembly is right (see the note
 * below); *quoting* the assembly as evidence was not. On the evaluation corpus
 * it produced 35 "evidence" quotes that appeared nowhere in the CV, including
 * entire roles rendered as one paragraph-long quotation. A unit with `parts`
 * is cited by the parts that carried the requirement's words.
 */
interface SearchUnit {
  line: string;
  inRole: boolean;
  parts?: EvidenceRef[];
  /** For a unit assembled from several lines: those lines, in the order that makes `line`. */
  pieces?: string[];
  /** An education entry: a date range still open means not finished. */
  education?: boolean;
}

function roleHeadingRef(role: ParsedCv["roles"][number]): EvidenceRef {
  return {
    source: "cv",
    quote: (role.heading ?? `${role.title}, ${role.company}`).trim(),
    locator: `${role.title}, ${role.company} · title`,
  };
}

function searchableLines(cv: ParsedCv): SearchUnit[] {
  const lines: SearchUnit[] = [];
  for (const role of cv.roles) {
    const heading = roleHeadingRef(role);
    lines.push({ line: `${role.title} ${role.company}`, inRole: true, parts: [heading] });
    for (const bullet of role.bullets) lines.push({ line: bullet, inRole: true });

    /*
     * The role as a whole, not just its parts.
     *
     * Requirements are routinely evidenced *across* a role rather than inside
     * one line of it: "Valid NMC registration as a Registered Nurse" is proved
     * by the job title on one line and "NMC registered since 2019" on another.
     * Testing every line in isolation meant neither line carried all the
     * tokens, so a nurse with the registration stated plainly in a dated
     * nursing role was told no evidence of it existed anywhere in their CV.
     *
     * A person reading that CV would not hesitate. Adding the concatenation as
     * one more searchable unit lets the matcher read it the same way, without
     * loosening the all-tokens rule that keeps single-line matches honest.
     */
    if (role.bullets.length) {
      lines.push({
        line: `${role.title} ${role.company} ${role.bullets.join(" ")}`,
        inRole: true,
        parts: [heading, ...role.bullets.map((bullet) => cvRef(cv, bullet))],
        pieces: [`${role.title} ${role.company}`, ...role.bullets],
      });
    }
  }
  for (const project of cv.projects) {
    lines.push({
      line: `${project.name} ${project.description}`,
      inRole: true,
      pieces: [project.name, project.description],
      parts: [
        { source: "cv", quote: project.name.trim(), locator: `Projects · ${project.name}` },
        { source: "cv", quote: project.description.trim(), locator: `Projects · ${project.name}` },
      ],
    });
  }
  for (const skill of cv.skills) {
    for (const line of skill.evidence) lines.push({ line, inRole: false });
  }
  /*
   * The skills section as written. A line here can only ever make a
   * requirement "listed, not shown" — it is never in a role — which is
   * exactly the distinction a skills list deserves. Lines the taxonomy
   * already carried are not added twice.
   */
  const seenLines = new Set(lines.map((entry) => entry.line));
  for (const line of cv.skillLines ?? []) {
    if (!seenLines.has(line)) lines.push({ line, inRole: false });
  }
  for (const entry of cv.education) {
    lines.push({
      line: `${entry.credential} ${entry.institution}`,
      inRole: false,
      education: true,
      // Read as written, dates included: "2024 – Present" is not finished.
      ...(entry.line ? { pieces: [entry.line] } : {}),
      parts: [
        entry.line
          ? { source: "cv", quote: entry.line.trim(), locator: "Education" }
          : { source: "cv", quote: entry.credential.trim(), locator: "Education" },
      ],
    });
  }
  for (const certification of cv.certifications) {
    lines.push({ line: certification, inRole: false });
  }
  if (cv.headline) lines.push({ line: cv.headline, inRole: false });
  return lines;
}

/**
 * How directly a search unit shows something: the strongest reading of its
 * lines under which `shows` still finds it (see ./attribution), or null.
 *
 * An assembled unit is read line by line, so a role cannot borrow the words
 * of someone else's clause from one bullet to complete a match in another.
 * An education entry is read with its dates: "2024 – Present" is a course
 * not yet finished.
 */
function unitInvolvement(
  unit: SearchUnit,
  shows: (line: string, parts?: EvidenceRef[]) => boolean,
): Involvement | null {
  const options = { education: unit.education };
  const pieces = unit.pieces ?? [unit.line];
  const present = new Set<Involvement>(["own"]);
  for (const piece of pieces) for (const level of levelsIn(piece, options)) present.add(level);
  for (const part of unit.parts ?? []) for (const level of levelsIn(part.quote, options)) present.add(level);
  if (present.size === 1) return shows(unit.line, unit.parts) ? "own" : null;
  for (const level of INVOLVEMENT_ORDER) {
    if (!present.has(level)) continue;
    const line = pieces.map((piece) => maskTo(piece, level, options)).join(" ");
    const parts = unit.parts?.map((part) => ({ ...part, quote: maskTo(part.quote, level, options) }));
    if (shows(line, parts)) return level;
  }
  return null;
}

/** Named, if not shown: a skills line, summary or education entry that is not someone else's or unfinished. */
function namedLevel(level: Involvement): boolean {
  return INVOLVEMENT_ORDER.indexOf(level) <= INVOLVEMENT_ORDER.indexOf("exposure");
}

/**
 * Match a requirement the taxonomy has never heard of, using the listing's own
 * words against the CV's own words.
 *
 * The rule is deliberately strict: *every* content token of the requirement
 * must appear in a single CV line. "Counterparty risk" is not satisfied by a CV
 * that says "risk" somewhere and "counterparty" somewhere else, and a looser
 * rule would let almost any requirement containing a common word match almost
 * any CV. The cost of strictness is that a real match phrased differently reads
 * as missing — which is the right way round, because "No evidence found in your
 * CV" invites the candidate to check, while a false "strongly evidenced" tells
 * them to stop looking at the very thing that will sink the interview.
 */
/**
 * Does this CV line cover a requirement token?
 *
 * Exact match first. Failing that, two long words that agree on their first six
 * characters are treated as the same word.
 *
 * ## Why a prefix rule rather than a better stemmer
 *
 * The stemmer handles inflections — "modelling"/"models", "engineering"/
 * "engineer" — but not the nominalisations English forms irregularly:
 * *registration* against *registered*, *certification* against *certified*,
 * *qualification* against *qualified*. No suffix table reduces those pairs to
 * one root without also mangling unrelated words.
 *
 * The cost of getting it wrong was severe and one-directional: a nurse whose CV
 * said "Registered Nurse" and "NMC registered since 2019" was told there was no
 * evidence of NMC registration anywhere in their CV. Six characters of
 * agreement between two long words is a strong signal, and the rare false
 * positive ("community" against "communication") costs a requirement being
 * marked met rather than a real qualification being denied.
 *
 * Short words are excluded entirely, because four characters of agreement is
 * not a signal — it would match "care" to "career".
 */
const PREFIX_MATCH_MIN = 6;

/**
 * Words that share six letters and nothing else.
 *
 * The prefix rule exists for registration/registered. It also read "booked
 * international shipments… audited the invoices" as proof of *internal audit*,
 * and "team communication" as proof of *community management* — both found by
 * the accuracy benchmark as false proofs. Two words in different families here
 * are never the same word, however many letters they share.
 */
const FALSE_FRIENDS: RegExp[] = [
  /^communit/, /^communicat/,
  /^internal/, /^internation/, /^internship/,
  /^physic$/, /^physical/, /^physician/,
  /^electric/, /^electron/,
  /^personal/, /^personnel/,
  /^product$/, /^production/, /^productiv/,
  /^organic/, /^organi[sz]/,
  /^generat/, /^general/,
];

function family(token: string): number {
  return FALSE_FRIENDS.findIndex((pattern) => pattern.test(token));
}

function covers(lineTokens: ReadonlySet<string>, token: string): boolean {
  if (lineTokens.has(token)) return true;
  if (token.length < PREFIX_MATCH_MIN) return false;

  const head = token.slice(0, PREFIX_MATCH_MIN);
  const mine = family(token);
  for (const candidate of lineTokens) {
    if (candidate.length < PREFIX_MATCH_MIN || !candidate.startsWith(head)) continue;
    const theirs = family(candidate);
    if ((mine >= 0 || theirs >= 0) && mine !== theirs) continue;
    return true;
  }
  return false;
}

/**
 * Do a short requirement's words sit together on this line?
 *
 * A requirement of two or three content words is usually one compound noun —
 * product photography, account management, customer complaints — and its
 * words carry that meaning only together. "Owned the product roadmap and
 * picked the photography partner" holds both words of *product photography*
 * and says nothing about it; the held-out benchmark caught it as a false
 * proof. The words must fall within a window of their own count plus two, so
 * "handled 40 customer complaints" and "managed 30 key accounts" still count.
 */
/**
 * A line's tokens, remembered.
 *
 * Every requirement in a listing searches every line of the CV, so the same
 * few dozen lines were tokenised once per requirement — and a gap simulation
 * re-scores the listing many times over. Tokenising is a pure function of the
 * text, so the cache is keyed by the text itself and cannot go stale. It is
 * bounded: past the cap it starts again rather than growing with every CV a
 * long-lived server process ever reads. Callers must not mutate the set.
 */
const TOKEN_CACHE_CAP = 4000;
const tokenCache = new Map<string, ReadonlySet<string>>();

function tokenSet(line: string): ReadonlySet<string> {
  const known = tokenCache.get(line);
  if (known) return known;
  if (tokenCache.size >= TOKEN_CACHE_CAP) tokenCache.clear();
  const tokens = new Set(requirementTokens(line));
  tokenCache.set(line, tokens);
  return tokens;
}

function withinReach(line: string, group: string[]): boolean {
  const words = line
    .toLowerCase()
    .replace(/[^a-z0-9+#./\- ]/g, " ")
    .split(/[\s/\-]+/)
    .map((word) => word.replace(/^[.]+|[.]+$/g, ""))
    .filter(Boolean)
    .map(lemma);
  const positions = group.map((token) =>
    words.flatMap((word, index) => (covers(new Set([word]), token) ? [index] : [])),
  );
  if (positions.some((list) => !list.length)) return false;
  const reach = group.length + 2;
  const walk = (index: number, low: number, high: number): boolean => {
    if (index === positions.length) return high - low + 1 <= reach;
    return positions[index].some((at) => walk(index + 1, Math.min(low, at), Math.max(high, at)));
  };
  return walk(0, Infinity, -Infinity);
}

/* ------------------------------------------------------------ Concepts --- */

const STRENGTH_ORDER: MatchStrength[] = ["missing", "weak", "needs-evidence", "partial", "strong"];

/**
 * Judge a requirement by the concepts it names.
 *
 * Final, by design: a requirement that names a concept is never handed on to
 * word overlap afterwards, because word overlap is exactly what read "motion
 * sensor firmware" as motion design. Every concept the requirement names must
 * be shown; the row takes the weakest of them.
 *
 * Only whole lines are searched — a role's title, one bullet, one project,
 * one skills line — never a role assembled into one string, so a concept's
 * phrase cannot be stitched together from two different sentences.
 */
function classifyByConcepts(concepts: Concept[], cv: ParsedCv): MatchResult {
  const units = searchableLines(cv).filter((unit) => !unit.parts || unit.parts.length === 1);

  const results: MatchResult[] = concepts.map((concept) => {
    const graded = units.flatMap((unit) => {
      const level = unitInvolvement(unit, (line) => lineShows(concept, line));
      return level ? [{ unit, level }] : [];
    });
    const refsOf = (hits: typeof graded) =>
      dedupeRefs(hits.flatMap(({ unit }) => unit.parts ?? [cvRef(cv, unit.line)])).slice(0, 3);

    const own = graded.filter((hit) => hit.unit.inRole && hit.level === "own");
    if (own.length) {
      const proof = refsOf(own);
      const substantive = proof.some((ref) => /\d/.test(ref.quote) && ref.quote.length > 60);
      const strength: MatchStrength = proof.length >= 2 || substantive ? "strong" : "partial";
      return { strength, evidence: "", proof, related: [] };
    }
    const shared = graded.filter((hit) => hit.unit.inRole && isShared(hit.level));
    if (shared.length) return sharedResult(strongestLevel(shared.map((hit) => hit.level)), refsOf(shared));

    const named = graded.filter((hit) => !hit.unit.inRole && namedLevel(hit.level));
    if (named.length) {
      return {
        strength: "needs-evidence",
        evidence: "",
        proof: [],
        related: [named[0].unit.parts?.[0] ?? cvRef(cv, named[0].unit.line)],
      };
    }
    if (graded.length) {
      const level = strongestLevel(graded.map((hit) => hit.level));
      const hit = graded.find((entry) => entry.level === level)!;
      return notOwnResult(level, hit.unit.parts?.[0] ?? cvRef(cv, hit.unit.line));
    }
    return { strength: "missing", evidence: "", proof: [], related: [] };
  });

  const weakest = [...results].sort(
    (a, b) => STRENGTH_ORDER.indexOf(a.strength) - STRENGTH_ORDER.indexOf(b.strength),
  )[0];

  if (weakest.strength === "strong" || weakest.strength === "partial") {
    const proof = dedupeRefs(results.flatMap((result) => result.proof)).slice(0, 3);
    // Any concept shown only through help or team work makes the row that.
    const shared = results.find((result) => result.involvement);
    if (shared?.involvement) return sharedResult(shared.involvement, proof);
    return {
      strength: weakest.strength,
      evidence:
        proof.length >= 2
          ? `Demonstrated in ${proof.length} places in your roles`
          : `“${truncate(proof[0]?.quote ?? "", 110)}”`,
      proof,
      related: [],
    };
  }
  if (weakest.strength === "needs-evidence") {
    return {
      strength: "needs-evidence",
      evidence: "Named in your CV, but not shown in any role",
      proof: [],
      related: weakest.related,
    };
  }
  if (weakest.involvement) return weakest;
  return { strength: "missing", evidence: "Not in your CV", proof: [], related: [] };
}

/**
 * Cite a search unit as evidence.
 *
 * A plain line is quoted as itself. An assembled unit is cited by the parts
 * that contribute at least one of the requirement's words, so a requirement
 * proved across a title and two bullets is shown as those three lines, each
 * with its own locator — never as the assembly.
 */
function cite(cv: ParsedCv, unit: SearchUnit, groups: string[][]): EvidenceRef[] {
  if (!unit.parts) return [cvRef(cv, unit.line)];
  const wanted = new Set(groups.flat());
  const carrying = unit.parts.filter((part) => {
    const tokens = tokenSet(part.quote);
    return [...wanted].some((token) => covers(tokens, token));
  });
  return (carrying.length ? carrying : unit.parts.slice(0, 1)).slice(0, 3);
}

function classifyPhraseMatch(requirement: JobRequirement, cv: ParsedCv): MatchResult {
  const groups = requirement.tokenGroups?.length
    ? requirement.tokenGroups
    : [requirement.tokens];
  const concepts = conceptsIn(requirement.label);
  if (concepts.length) return classifyByConcepts(concepts, cv);

  if (!groups.some((group) => group.length)) {
    return { strength: "missing", evidence: "Not in your CV", proof: [], related: [] };
  }

  const hits: (SearchUnit & { level: Involvement })[] = [];
  const partials: (SearchUnit & { covered: number })[] = [];

  /*
   * Does this line (and, for an assembled role, its parts) carry the
   * requirement? Asked of the line as written, then — when it does — of the
   * line with other people's work, exposure and unfinished things taken out,
   * to see how much of it is the candidate's own.
   */
  const coverage = (line: string, unitParts: EvidenceRef[] | undefined, assembled: boolean) => {
    const lineTokens = tokenSet(line);
    // Any one alternative satisfying the line satisfies the requirement.
    let best = 0;
    let matched = false;
    for (const group of groups) {
      if (!group.length) continue;
      const covered = group.filter((token) => covers(lineTokens, token)).length;
      /*
       * A whole role, stitched into one string, may only fill in a minority
       * of the requirement's words: some single line of it must carry most of
       * them. Without this, "Product Manager" in a title and "picked the
       * photography partner" in a bullet added up to proof of *product
       * photography* — a false proof the held-out benchmark found. A two-word
       * requirement must now sit on one line, while "Registered Nurse" in the
       * title plus "NMC registered since 2019" in a bullet still proves NMC
       * registration, which is what the assembly was for.
       */
      /*
       * Two words are one compound noun: they must sit together on one line.
       * Three or more may be spread across a role, as long as one line of it
       * carries most of them — "prioritised the backlog with the engineering
       * lead" and "…before it went on the roadmap" show *prioritising a roadmap
       * with engineering*, and the quality suite holds that.
       */
      const compound = group.length === 2;
      // Only a line holding every word can match, so only then is it worth
      // asking whether the words sit together.
      const anchored = () =>
        assembled
          ? !compound &&
            (unitParts ?? []).some((part) => {
              const partTokens = tokenSet(part.quote);
              return group.filter((token) => covers(partTokens, token)).length * 2 > group.length;
            })
          : !compound || withinReach(line, group);
      if (covered === group.length && anchored()) matched = true;
      best = Math.max(best, covered / group.length);
    }
    return { best, matched };
  };

  for (const entry of searchableLines(cv)) {
    const assembled = (entry.parts?.length ?? 0) > 1;
    const { best, matched } = coverage(entry.line, entry.parts, assembled);
    if (matched) {
      const level = unitInvolvement(entry, (line, parts) => coverage(line, parts, assembled).matched) ?? "own";
      hits.push({ ...entry, level });
    }
    // Wording more than half covered is worth surfacing as adjacent, never as
    // a match.
    else if (best > 0.5) partials.push({ ...entry, covered: best });
  }

  /*
   * Single lines before assemblies. A bullet that carries every token on its
   * own is the best possible evidence and should be what is quoted; the
   * whole-role unit is the fallback for requirements proved across lines.
   */
  const roleHits = hits
    .filter((entry) => entry.inRole && entry.level === "own")
    .sort((a, b) => Number(Boolean(a.parts)) - Number(Boolean(b.parts)));
  if (roleHits.length) {
    const proof = dedupeRefs(roleHits.flatMap((entry) => cite(cv, entry, groups))).slice(0, 3);
    const lead = proof[0]?.quote ?? roleHits[0].line;
    const substantive = proof.some((ref) => /\d/.test(ref.quote) && ref.quote.length > 60);
    if (proof.length >= 2 || substantive) {
      return {
        strength: "strong",
        evidence:
          proof.length >= 2
            ? `Demonstrated in ${proof.length} places in your roles`
            : `“${truncate(lead, 110)}”`,
        proof,
        related: [],
      };
    }
    return {
      strength: "partial",
      evidence: `“${truncate(lead, 110)}”`,
      proof,
      related: [],
    };
  }

  /*
   * Shown only through help or a team's work: shown, never more than once.
   * Then named outside a role. Then lines that are someone else's work,
   * exposure or unfinished, quoted so the reader sees why they do not count.
   */
  const shared = hits.filter((entry) => entry.inRole && isShared(entry.level));
  if (shared.length) {
    return sharedResult(
      strongestLevel(shared.map((entry) => entry.level)),
      dedupeRefs(shared.flatMap((entry) => cite(cv, entry, groups))).slice(0, 3),
    );
  }

  const namedHits = hits.filter((entry) => !entry.inRole && namedLevel(entry.level));
  if (namedHits.length) {
    return {
      strength: "needs-evidence",
      evidence: "Named in your CV, but not shown in any role",
      proof: [],
      related: cite(cv, namedHits[0], groups).slice(0, 1),
    };
  }

  if (hits.length) {
    const level = strongestLevel(hits.map((entry) => entry.level));
    const hit = hits.find((entry) => entry.level === level)!;
    return notOwnResult(level, cite(cv, hit, groups)[0]);
  }

  if (partials.length) {
    const best = partials.sort((a, b) => b.covered - a.covered)[0];
    return {
      strength: "weak",
      evidence: `Partly related wording only`,
      proof: [],
      related: cite(cv, best, groups).slice(0, 1),
    };
  }

  /*
   * A named tool inside a sentence.
   *
   * "Experience running campaigns in HubSpot" asks for three words, and a CV
   * whose skills list reads "HubSpot" carries one — so it was reported as not
   * in the CV, beside the skills line that names it. The tool is the part a
   * skills list can answer. When the ad names a product (a capitalised word
   * that is not the sentence's first) and the skills section names the same
   * product, the honest reading is "listed, not shown": it is there, and no
   * role shows it in use. It never becomes a match from this alone.
   */
  const named = requirement.label
    .split(/[\s,()/]+/)
    .slice(1)
    .filter((word) => /^[A-Z][A-Za-z0-9+#.]*[A-Z0-9+#.][A-Za-z0-9+#.]*$|^[A-Z][a-z]{2,}[A-Z]/.test(word) || /^[A-Z][a-z]{3,}$/.test(word))
    .map((word) => word.toLowerCase().replace(/[.]+$/, ""));
  if (named.length) {
    const listed = (cv.skillLines ?? []).find((line) =>
      named.some((name) => line.toLowerCase().split(/[\s,;|/()•·]+/).includes(name)),
    );
    if (listed) {
      return {
        strength: "needs-evidence",
        evidence: "Named in your skills list, but not shown in any role",
        proof: [],
        related: [cvRef(cv, listed)],
      };
    }
  }

  return { strength: "missing", evidence: "Not in your CV", proof: [], related: [] };
}

/**
 * Degree levels, so "a Master's" can be answered by a PhD but not by a BSc.
 */
const DEGREE_LEVEL: [RegExp, number][] = [
  [/\b(ph\.?d|doctorate|doctoral|dphil)\b/i, 3],
  [/\b(master|msc|m\.?s\.?c|m\.?sc|mba|m\.?eng|meng|ma\b|m\.?a\.?\b)\b/i, 2],
  [/\b(bachelor|bsc|b\.?s\.?c|b\.?sc|b\.?eng|beng|ba\b|b\.?a\.?\b|undergraduate)\b/i, 1],
];

function degreeLevel(text: string): number {
  for (const [pattern, level] of DEGREE_LEVEL) if (pattern.test(text)) return level;
  return 0;
}

/**
 * Does the CV establish this credential?
 *
 * A credential is held or it is not, and the place it is established is the
 * education section — not word overlap with a role bullet. The generic phrase
 * matcher did the latter and got it exactly wrong on a real CV: asked for a
 * "Master's Degree in Finance, Economics, Accounting or Financial engineering",
 * it matched the bullet "Assisted audit teams with testing financial controls,
 * account reconciliations and supporting documentation", concluded the degree
 * was "Named in your CV, but not shown in any role", and recommended the
 * candidate move their Master's degree into the role where they used it.
 *
 * The candidate had no such degree. The product asserted a qualification they
 * do not hold, which is the single worst thing it could get wrong.
 *
 * So: three states only. Held at or above the level asked for, held below it,
 * or absent. There is no partial credit for most of a degree.
 */
function classifyCredential(requirement: JobRequirement, cv: ParsedCv): MatchResult {
  const wanted = degreeLevel(requirement.label);
  const entries = cv.education ?? [];

  const describe = (entry: CvEducation) =>
    `${entry.credential}${entry.field ? `, ${entry.field}` : ""} — ${entry.institution}`;
  /* The quote is the CV's own line; `describe` is for the summary sentence. */
  const quoteOf = (entry: CvEducation): EvidenceRef => ({
    source: "cv",
    quote: (entry.line ?? describe(entry)).trim(),
    locator: "Education",
  });

  if (wanted > 0) {
    /*
     * A degree still being studied is not held: "MSc Data Science (expected
     * 2027)" and "BSc Nursing, 2024 – Present" were both counted as a degree
     * at that level.
     */
    const graded = entries
      .map((entry) => ({
        entry,
        level: degreeLevel(`${entry.credential} ${entry.field ?? ""}`),
        status:
          involvementIn(entry.line ?? describe(entry), (text) => degreeLevel(text) > 0, { education: true }) ??
          ("own" as Involvement),
      }))
      .filter((candidate) => candidate.level > 0);
    const finished = graded.filter((candidate) => candidate.status === "own" || candidate.status === "exposure");
    const held = [...finished].sort((a, b) => b.level - a.level)[0];

    if (held && held.level >= wanted) {
      return {
        strength: "strong",
        evidence: describe(held.entry),
        proof: [quoteOf(held.entry)],
        related: [],
      };
    }

    const unfinished = graded
      .filter((candidate) => !finished.includes(candidate) && candidate.level >= wanted)
      .sort((a, b) => b.level - a.level)[0];
    if (unfinished) {
      return notOwnResult(
        unfinished.status === "lapsed" ? "lapsed" : "in-progress",
        quoteOf(unfinished.entry),
        "missing",
      );
    }

    return {
      strength: "missing",
      evidence: held
        ? `Your CV shows ${describe(held.entry)}, below the level this listing asks for`
        : "No qualification at this level was found in your education section",
      proof: [],
      // The lower degree is shown as related, not as proof: it is the closest
      // true thing, and hiding it would be as misleading as counting it.
      related: held ? [quoteOf(held.entry)] : [],
    };
  }

  return classifyCertificate(requirement, cv);
}

/** Words that say a credential is required without saying which one. */
const CREDENTIAL_WORDS =
  /\b(valid|current|full|clean|holder|held|certifications?|certificates?|certified|qualifications?|licen[cs]es?|licen[cs]ed|cards?|accredited|accreditation|in[\s-]date)\b/gi;

const LEVEL = /\blevel\s*(\d)\b/i;

/** Every line of the CV as written, without bullet glyphs. */
function cvLines(cv: ParsedCv): string[] {
  return cv.raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*([•▪◦*\-–—]|\d+[.)])\s+/, "").trim())
    .filter((line) => line.length > 1);
}

/** Where a line sits, for the citation. */
function credentialLocator(cv: ParsedCv, line: string): string {
  const flat = (value: string) => value.replace(/\s+/g, " ").trim().toLowerCase();
  if (cv.certifications.some((entry) => flat(entry) === flat(line))) return "Certifications";
  if (cv.education.some((entry) => flat(entry.line ?? entry.credential) === flat(line))) return "Education";
  return locateInCv(cv, line);
}

/**
 * A certificate, licence or card: held, or not.
 *
 * This looked only in the education section, so a Basic Life Support
 * certificate, a Level 2 food hygiene certificate and a driving licence — all
 * listed under Certifications, where people put them — were reported as "not
 * found". The accuracy benchmark caught all three.
 *
 * The whole CV is searched now, for the credential's own name as a phrase:
 * the words that only say "a credential is needed" (valid, certificate,
 * licence, card) are set aside, and what remains must appear together on one
 * line. "Qualified" is kept, so "supported two solicitors" never proves
 * "qualified solicitor". A stated level is compared: a Level 3 does not prove a
 * Level 5.
 */
function classifyCertificate(requirement: JobRequirement, cv: ParsedCv): MatchResult {
  const wantedLevel = Number(requirement.label.match(LEVEL)?.[1] ?? 0);
  const bare = requirement.label.replace(LEVEL, " ").replace(CREDENTIAL_WORDS, " ").replace(/\s+/g, " ").trim();
  const names = abbreviationAlternatives(bare)
    .map((name) => phraseTokens(name).filter((token) => !["a", "an", "the", "of", "in", "and", "or"].includes(token)))
    .filter((tokens) => tokens.length);

  // Nothing left to look for: the listing named no particular credential.
  if (!names.length) return classifyPhraseMatch(requirement, cv);

  const lines = cvLines(cv);
  const contains = (text: string) => {
    const tokens = phraseTokens(text);
    return names.some((name) => containsPhrase(tokens, name, 1));
  };
  let below: { line: string; level: number } | null = null;
  /*
   * A line naming the credential that does not hold it: "working towards",
   * "(expired 2023)", "Provisional … licence", "exam booked", or someone
   * else's. The most nearly held is kept, to quote.
   */
  let notHeld: { line: string; status: Involvement } | null = null;
  for (const line of lines) {
    if (!contains(line)) continue;
    const status =
      involvementIn(line, contains, { education: credentialLocator(cv, line) === "Education" }) ??
      ("own" as Involvement);
    if (status !== "own" && status !== "exposure") {
      const kind: Involvement = status === "in-progress" || status === "lapsed" ? status : "others";
      if (!notHeld || INVOLVEMENT_ORDER.indexOf(kind) < INVOLVEMENT_ORDER.indexOf(notHeld.status)) {
        notHeld = { line, status: kind };
      }
      continue;
    }
    const level = Number(line.match(LEVEL)?.[1] ?? 0);
    if (wantedLevel && level && level < wantedLevel) {
      below ??= { line, level };
      continue;
    }
    return {
      strength: "strong",
      evidence: `“${truncate(line, 110)}”`,
      proof: [{ source: "cv", quote: line, locator: credentialLocator(cv, line) }],
      related: [],
    };
  }

  if (below) {
    return {
      strength: "missing",
      evidence: `Your CV shows Level ${below.level}, below the Level ${wantedLevel} this listing asks for`,
      proof: [],
      related: [{ source: "cv", quote: below.line, locator: credentialLocator(cv, below.line) }],
    };
  }
  if (notHeld) {
    return notOwnResult(
      notHeld.status,
      { source: "cv", quote: notHeld.line, locator: credentialLocator(cv, notHeld.line) },
      "missing",
    );
  }
  return { strength: "missing", evidence: "Not in your CV", proof: [], related: [] };
}

/* --------------------------------------------------------------- Years --- */

const YEARS_ASKED = /(\d{1,2})\s*\+?\s*(?:(?:[-–—]|to)\s*\d{1,2}\s*)?\+?\s*years?(?:'|’s)?\b/i;

/**
 * The years this requirement itself asks for, if its own clause states them.
 *
 * "5+ years of Python and experience with AWS" asks five years of Python, not
 * of AWS: the years apply only when the requirement's words sit in the clause
 * the number introduces.
 */
function yearsAsked(requirement: JobRequirement): number | null {
  const source = requirement.evidence || requirement.label;
  const match = source.match(YEARS_ASKED);
  if (!match || match.index === undefined) return null;
  const clause = source
    .slice(match.index + match[0].length)
    .split(/[;,.]|\band\b|\bor\b/i)[0]
    .toLowerCase();
  const tokens = requirementTokens(requirement.label);
  if (!tokens.length) return null;
  const clauseTokens = new Set(requirementTokens(clause));
  const present = tokens.filter((token) => covers(clauseTokens, token)).length;
  return present * 2 >= tokens.length ? Number(match[1]) : null;
}

/** Years of the roles the proof comes from; the whole CV when it cannot be placed. */
function yearsShown(cv: ParsedCv, proof: EvidenceRef[]): number {
  const roles = cv.roles.filter((role) =>
    proof.some((ref) => {
      const quote = ref.quote.trim();
      return (
        role.bullets.some((bullet) => bullet.trim() === quote) ||
        (role.heading ?? "").trim() === quote ||
        ref.locator.startsWith(`${role.title}, ${role.company}`)
      );
    }),
  );
  if (!roles.length) return cv.totalYears;
  return roles.reduce((sum, role) => sum + role.months, 0) / 12;
}

/**
 * Classify, then hold the result to the years the requirement asks for.
 *
 * The benchmark found a CV with under four years in software reported as
 * showing "8+ years of software engineering", while the experience section of
 * the same report said it fell short. A requirement row and the experience
 * score now agree: shown, but for fewer years than asked, is not shown.
 */
function classifyMatch(requirement: JobRequirement, cv: ParsedCv): MatchResult {
  const result = classifyMatchBase(requirement, cv);
  if (result.strength !== "strong" && result.strength !== "partial") return result;
  if (isCredential(requirement.label)) return result;
  const asked = yearsAsked(requirement);
  if (!asked) return result;
  const shown = yearsShown(cv, result.proof);
  if (shown + 0.25 >= asked) return result;
  const rounded = Math.round(shown * 10) / 10;
  return {
    strength: "weak",
    evidence: `About ${rounded} ${rounded === 1 ? "year" : "years"} in the roles that show it; this asks for ${asked}+`,
    proof: [],
    related: result.proof,
    assessment: "Shown, for fewer years than asked",
  };
}

/**
 * What the CV shows of a skill: the skill itself, plus every tool on the CV
 * that is a kind of it (`implies` in the taxonomy) — Airflow shows data
 * pipelines, Kubernetes shows containers. Never the other way: a generic
 * "built ETL jobs" is adjacent to Airflow, and is judged as adjacent.
 */
export function heldSkill(cv: ParsedCv, canonical: string): ParsedCv["skills"][number] | null {
  const direct = cv.skills.find((skill) => skill.canonical === canonical);
  const kinds = cv.skills.filter((skill) => getSkill(skill.canonical)?.implies?.includes(canonical));
  if (!kinds.length) return direct ?? null;
  const base = direct ?? kinds[0];
  return {
    ...base,
    years: Math.max(direct?.years ?? 0, ...kinds.map((skill) => skill.years ?? 0)) || null,
    evidence: [...new Set([...(direct?.evidence ?? []), ...kinds.flatMap((skill) => skill.evidence)])],
  };
}

function classifyMatchBase(requirement: JobRequirement, cv: ParsedCv): MatchResult {
  // A credential is answered by the education section or not at all — never by
  // wording that happens to overlap with a role bullet.
  if (isCredential(requirement.label)) return classifyCredential(requirement, cv);

  // Requirements outside the taxonomy have no canonical to compare against, so
  // they are matched on wording instead.
  if (!requirement.known) return classifyPhraseMatch(requirement, cv);

  /*
   * A disjunctive requirement is met by *any* of its alternatives.
   *
   * "Strong proficiency in Go or Rust" is one requirement offering a choice.
   * Matching only the primary canonical meant a candidate with eleven years of
   * Go was scored against Rust and marked missing — the listing offered an
   * option and the scorer turned it into an obligation. Whichever alternative
   * the CV actually evidences becomes the one that is scored, and the row is
   * relabelled so the reader sees why it passed.
   */
  const alternatives =
    requirement.alternativeCanonicals?.length
      ? requirement.alternativeCanonicals
      : [requirement.canonical];

  const evidenced = alternatives.find((key) => heldSkill(cv, key));
  const canonical = evidenced ?? requirement.canonical;
  const direct = heldSkill(cv, canonical);

  if (direct) {
    /*
     * Each line is read for whose work it describes. "Helped the platform
     * team migrate 14 services to Kubernetes" is shown, but only once;
     * "…the platform team, who migrated our services to Kubernetes" is not
     * shown at all. A line the skill test cannot find again is left as it
     * was read.
     */
    const kinds = cv.skills
      .filter((skill) => getSkill(skill.canonical)?.implies?.includes(canonical))
      .map((skill) => skill.canonical);
    const names = (text: string) => [canonical, ...kinds].some((key) => mentionsSkill(text, key));
    const graded = direct.evidence
      .filter((line) => !looksLikeSkillsList(line, cv))
      .map((line) => ({ line, level: involvementIn(line, names) ?? ("own" as Involvement) }));
    const proofLines = graded.filter((entry) => entry.level === "own").map((entry) => entry.line);
    const sharedLines = graded.filter((entry) => isShared(entry.level));
    const listLines = direct.evidence.filter((line) => looksLikeSkillsList(line, cv));
    const proof = proofLines.map((line) => cvRef(cv, line));

    if (proofLines.length >= 2) {
      return {
        strength: "strong",
        evidence: direct.years
          ? `${direct.years} years, referenced in ${proofLines.length} places`
          : `Demonstrated in ${proofLines.length} role bullets`,
        proof,
        related: [],
      };
    }

    if (proofLines.length === 1) {
      // A single bullet that states scale or outcome is real evidence, not a
      // passing mention — treat it as strong rather than penalising a concise CV.
      const substantive = /\d/.test(proofLines[0]) && proofLines[0].length > 60;
      return {
        strength: substantive ? "strong" : "partial",
        evidence: `“${truncate(proofLines[0], 110)}”`,
        proof,
        related: [],
      };
    }

    if (sharedLines.length) {
      return sharedResult(
        strongestLevel(sharedLines.map((entry) => entry.level)),
        sharedLines.map((entry) => cvRef(cv, entry.line)),
      );
    }

    const weaker = graded.filter((entry) => entry.level !== "own" && !isShared(entry.level));
    if (!listLines.length && weaker.length) {
      const level = strongestLevel(weaker.map((entry) => entry.level));
      return notOwnResult(level, cvRef(cv, weaker.find((entry) => entry.level === level)!.line));
    }

    return {
      strength: "needs-evidence",
      evidence: "Listed in your skills section, but not shown in any role",
      proof: [],
      // The skills-list line *is* the only evidence, so quote it — the point of
      // the recommendation is that this line needs to move somewhere else.
      related: listLines.slice(0, 1).map((line) => cvRef(cv, line)),
    };
  }

  // Adjacent experience — related but not the thing itself.
  const definition = getSkill(canonical);
  const adjacentHit = cv.skills.find((skill) => {
    const skillDefinition = getSkill(skill.canonical);
    return (
      definition?.adjacent?.includes(skill.canonical) ||
      skillDefinition?.adjacent?.includes(canonical)
    );
  });
  if (adjacentHit) {
    const bestLine =
      adjacentHit.evidence.find((line) => !looksLikeSkillsList(line, cv)) ??
      adjacentHit.evidence[0];
    return {
      strength: "weak",
      evidence: `Adjacent experience only (${adjacentHit.label})`,
      proof: [],
      related: bestLine
        ? [
            {
              ...cvRef(cv, bestLine),
              locator: `${adjacentHit.label} · ${locateInCv(cv, bestLine)}`,
            },
          ]
        : [],
    };
  }

  return {
    strength: "missing",
    evidence: "Not in your CV",
    proof: [],
    related: [],
  };
}

/** Plain verdict shown above the evidence trail. */
const ASSESSMENT: Record<MatchStrength, string> = {
  strong: "Proven in a job",
  partial: "Mentioned once",
  "needs-evidence": "Listed, not shown",
  weak: "Something similar, not this",
  missing: "Not in your CV",
};

function gapFor(strength: MatchStrength, label: string, involvement?: MatchResult["involvement"]): string | null {
  switch (involvement) {
    case "contributed":
    case "team":
      return `What you did yourself for “${label}”, and how big it was.`;
    case "exposure":
      return `“${label}” done by you, in a job or a project.`;
    case "in-progress":
      return `“${label}”, finished.`;
    case "lapsed":
      return `“${label}”, renewed.`;
    case "others":
      return `“${label}” done by you, not by someone else.`;
  }
  switch (strength) {
    case "strong":
      return null;
    case "partial":
      return `A second example of ${label}, from different work.`;
    case "needs-evidence":
      return `${label} inside one of your jobs — where, how big, and what came of it.`;
    case "weak":
      return `${label} itself. What you have is close to it, not it.`;
    case "missing":
      return `Anywhere in your CV that shows you have done ${label}.`;
  }
}

/** The arithmetic behind one requirement's contribution, itemised. */
function contributionsFor(
  strength: MatchStrength,
  importance: RequirementImportance,
  related: EvidenceRef[],
): ScoreContribution[] {
  const direct: ScoreContribution["verdict"] =
    strength === "strong" ? "positive" : strength === "missing" ? "absent" : "partial";

  return [
    {
      label: `${importance === "required" ? "Required" : "Preferred"} skill match`,
      verdict:
        strength === "strong"
          ? "positive"
          : strength === "missing" || strength === "weak"
            ? "absent"
            : "partial",
    },
    { label: "Direct evidence in a role", verdict: direct },
    {
      label: "Related experience",
      verdict: related.length ? "positive" : "absent",
    },
  ];
}

/**
 * The recommended action for one requirement.
 *
 * Each branch names the specific place the change goes and, where the CV
 * already contains a candidate line, quotes it. The `missing` branch is
 * deliberately conditional — it never assumes the candidate has the skill, and
 * says so in the negative case rather than implying they should claim it.
 */
/**
 * Roughly how long acting on this row takes.
 *
 * Deliberately coarse — these are minutes-of-effort bands, not estimates — but
 * they are the difference between a list of things to do and a list a person
 * can choose from tonight. The ordering is the honest one: relocating a line
 * you already wrote is quicker than finding a second example, and a credential
 * you do not hold is not a writing task at all.
 *
 * `null` means there is nothing to do: the requirement is already evidenced, or
 * it is missing and no amount of editing changes that.
 */
function effortFor(strength: MatchStrength, label: string, involvement?: MatchResult["involvement"]): number | null {
  if (strength === "strong") return null;
  // Saying which part was yours is a rewording.
  if (involvement === "contributed" || involvement === "team") return 10;
  // Finishing a qualification, renewing one, or doing the work yourself is
  // not a writing task.
  if (involvement) return null;
  if (isCredential(label)) return strength === "missing" ? null : 5;
  switch (strength) {
    case "needs-evidence":
      // The line exists; it moves into a role and gains specifics.
      return 15;
    case "partial":
      // A second example has to be recalled and written.
      return 20;
    case "weak":
      // Naming transferable work and stating the gap in a cover note.
      return 25;
    case "missing":
      // Nothing to write. The honest answer is that this is not a wording fix.
      return null;
    default:
      return null;
  }
}

function adviceFor(
  strength: MatchStrength,
  label: string,
  importance: RequirementImportance,
  cv: ParsedCv,
  proof: EvidenceRef[],
  related: EvidenceRef[],
  involvement?: MatchResult["involvement"],
): string | null {
  /*
   * A credential gets different advice, not differently-worded advice.
   *
   * Every branch below assumes the requirement is something you did: it offers
   * to move it into a role bullet, to add a second example, to name the
   * transferable work. None of that applies to a degree. Running one through
   * the `missing` branch produced "If you have used Master's Degree in Finance,
   * Economics, Accounting or Financial engineering — a migration, a project, an
   * on-call rotation — add it with the specifics", which was the headline
   * recommendation on the dashboard.
   *
   * There is no honest way to write around a credential you do not hold, so
   * this does not pretend otherwise. It says what to check if you do hold it,
   * and what to do with the application if you do not.
   */
  if (isCredential(label)) {
    if (strength === "strong" || strength === "partial") return null;
    const said = related[0];
    if (involvement === "in-progress" && said) {
      return `Keep “${label}” on your CV with the date you expect to finish. A reader will not count it as held until then. Your CV says: “${truncate(said.quote, 90)}”.`;
    }
    if (involvement === "lapsed" && said) {
      return `If you have renewed “${label}”, put the new date on that line. If not, this job will need it renewed. Your CV says: “${truncate(said.quote, 90)}”.`;
    }
    /*
     * The credential is named, not called "this".
     *
     * These sentences opened "The listing states this as a required
     * credential…" — which reads fine directly under its own heading and is
     * useless anywhere else, and the plan lists recommendations away from the
     * rows they came from. A reader deciding what to do tonight should not have
     * to scroll back to find out what "this" was.
     */
    return importance === "required"
      ? `This job requires “${label}” and your CV does not show it. If you have it, add it to your education section with the place and the year. Whoever reads your CV looks for it directly and will not assume it. If you do not have it, no wording can hide that. Say so plainly, and lead with what you do have.`
      : `“${label}” is a nice-to-have here, not a requirement. If you have it, make sure it is easy to find in your education section. If you do not, it is not worth delaying this application over.`;
  }

  /*
   * The line is there; whose work it describes is the problem. Advice that
   * says "add a second example" or "you have done something close" would be
   * wrong here — the honest step is to say what their own part was.
   */
  if (involvement && (strength === "partial" || strength === "weak")) {
    const line = strength === "partial" ? proof[0] : related[0];
    const where = line ? ` “${truncate(line.quote, 90)}” (${line.locator})` : "";
    switch (involvement) {
      case "contributed":
        return `Say what you did yourself for “${label}”, and how big it was. Your CV only says you helped:${where}. If your part was smaller, keep the wording as it is.`;
      case "team":
        return `Say what you did yourself for “${label}”, and how big it was. Your CV only says your team did it:${where}.`;
      case "exposure":
        return `If you have done “${label}” yourself, say where and what for. Your CV only shows you saw or studied it:${where}. If you have not, say in your cover letter that you are learning it.`;
      case "in-progress":
        return `Keep “${label}” on your CV with the date you expect to finish. A reader will not count it until then. Your CV says:${where}.`;
      case "lapsed":
        return `If you have renewed “${label}”, put the new date on that line. Your CV says it has expired:${where}.`;
      case "others":
        return `If you did part of “${label}” yourself, say which part, in your own words. Your CV says someone else did it:${where}. If you did not, say so plainly in your cover letter.`;
    }
  }

  switch (strength) {
    case "needs-evidence": {
      const candidate = bestRelocationTarget(cv, label);
      return candidate
        ? `Your CV only lists ${label} in the skills section. The closest line you already have is “${truncate(candidate.quote, 90)}” (${candidate.locator}). If you really used ${label} there, move it into that line. Say what you used it for and how big the work was. If you did not use it there, leave it in the skills list.`
        : `Your CV lists ${label} in the skills section, but none of your jobs mention it. Move it into the job where you actually used it. Name the thing you built, how big it was, and what changed. If no job used it, it stays a claim and a reader will treat it as one.`;
    }
    case "partial": {
      const only = proof[0];
      return only
        ? `${label} appears once in your CV, in “${truncate(only.quote, 90)}” (${only.locator}). One mention looks like you were nearby when it happened. Add a second example from a different job, ideally one where the decision was yours. Then it looks like something you are good at.`
        : `${label} appears once in your CV. One mention looks like you were nearby when it happened. Add a second example from different work, and it looks like something you are good at.`;
    }
    case "weak": {
      const near = related[0];
      return near
        ? `You have done something close to ${label}, but not ${label} itself. The nearest thing in your CV is “${truncate(near.quote, 90)}” (${near.locator}). Point at that work. Then say plainly in your cover letter that ${label} is the part you have not done. They will notice either way, and saying it first looks better.`
        : `You have done something close to ${label}, but not ${label} itself. Name the closest thing you have really done, and be honest about the gap in your cover letter.`;
    }
    case "missing":
      return importance === "required"
        ? `The job requires ${label} and nothing in your CV shows it. If you have really done it, add it. Say where, when, and what came of it. If you have not done it, do not claim it. Say so plainly in your cover letter, and treat it as the most useful thing to go and learn before the next job like this one.`
        : `${label} is a nice-to-have here, and nothing in your CV shows it. Worth one line if you have really done it. Not worth delaying this application over.`;
    default:
      return null;
  }
}

/**
 * The CV line a claimed-but-unproven skill most plausibly belongs in.
 *
 * Chooses the longest bullet from the most recent role — the one with the most
 * substance to attach a clarification to. It never asserts the skill *was* used
 * there; the advice copy always makes the move conditional on the candidate
 * confirming it.
 */
function bestRelocationTarget(cv: ParsedCv, label: string): EvidenceRef | null {
  const token = label.toLowerCase().split(/[\s/]+/)[0];
  for (const role of cv.roles) {
    const direct = role.bullets.find((bullet) => bullet.toLowerCase().includes(token));
    if (direct) return cvRef(cv, direct);
  }
  const recent = cv.roles[0];
  const longest = recent?.bullets
    .filter((bullet) => bullet.length > 40)
    .sort((a, b) => b.length - a.length)[0];
  return longest ? cvRef(cv, longest) : null;
}

/**
 * What-if scoring, for the gap simulator only. Every real X-Ray scores without
 * it.
 */
export interface ScoringOptions {
  /** Requirements to take as shown in a role. */
  assume?: (requirement: JobRequirement) => boolean;
  /**
   * Classifications already made against this CV, reused across re-scores.
   *
   * A simulation re-scores the same job many times with one requirement
   * changed; every other row classifies exactly as it did the first time, and
   * classifying is three quarters of the engine's cost. Keyed by the
   * requirement object, so it is only valid for one CV — the caller owns it
   * and discards it with the CV.
   */
  classified?: Map<JobRequirement, MatchResult>;
}

function classifyOnce(requirement: JobRequirement, cv: ParsedCv, classified?: Map<JobRequirement, MatchResult>): MatchResult {
  const known = classified?.get(requirement);
  if (known) return known;
  const result = classifyMatch(requirement, cv);
  classified?.set(requirement, result);
  return result;
}

function scoreSkills(job: ParsedJob, cv: ParsedCv, { assume, classified }: ScoringOptions = {}) {
  /*
   * Dispositions are excluded from the score.
   *
   * "Highly motivated", "works well in a team" and "sound judgment" are real
   * requirements — the listing asks for them — but no reading of a CV
   * establishes whether someone has them. Scoring them would mean inventing a
   * verdict, and scoring them as *missing* would quietly punish every candidate
   * for the one thing a CV structurally cannot show.
   */
  const scoreable = job.requirements.filter((requirement) => requirement.kind !== "soft");

  // Total weight, needed up front so each row can report the points it is
  // individually leaving on the table rather than an abstract "improve this".
  const totalWeight = scoreable.reduce(
    (sum, requirement) => sum + IMPORTANCE_WEIGHT[requirement.importance],
    0,
  );

  const rows: SkillMatchRow[] = scoreable.map((requirement) => {
    /*
     * The gap simulator's question — "what if your CV showed this?" — is
     * answered by the real engine with one requirement taken as shown, so the
     * figure it reports is the engine's, down to how experience relevance
     * moves with it. Never set outside a simulation.
     */
    const { strength, evidence, proof, related, assessment, involvement } = assume?.(requirement)
      ? {
          strength: "strong" as MatchStrength,
          evidence: "Taken as shown, for the simulation",
          proof: [],
          related: [],
          assessment: undefined,
          involvement: undefined,
        }
      : classifyOnce(requirement, cv, classified);
    const weight = IMPORTANCE_WEIGHT[requirement.importance];

    // What this one row could still contribute to the *overall* score if its
    // evidence reached the honest ceiling for its match type.
    const creditNow = MATCH_CREDIT[strength];
    /*
     * Seen, studied, unfinished, expired, or someone else's: no wording earns
     * these, exactly as for a missing requirement. Only saying what your own
     * part was — for help and team work — is a rewrite.
     */
    const notYours =
      involvement === "exposure" || involvement === "in-progress" || involvement === "lapsed" || involvement === "others";
    const creditPotential = notYours
      ? creditNow
      : MATCH_CREDIT[
          strength === "needs-evidence" || strength === "partial"
            ? "strong"
            : strength === "weak"
              ? "partial"
              : strength
        ];
    /*
     * To a tenth of a point, not a whole one.
     *
     * On a long listing a preferred requirement carries a small share of the
     * skills dimension, and whole-point rounding turned every such gap into
     * "costs 0 points" — the reader was told the requirement did not matter.
     * The arithmetic still reconstructs the score (that happens on the
     * dimension, above); these two figures are for stating significance, and
     * `formatPoints` renders anything under a point as "<1".
     */
    const tenth = (value: number) => Math.round(value * 10) / 10;
    const pointsAvailable =
      totalWeight > 0
        ? tenth(((creditPotential - creditNow) * weight * 100 * WEIGHTS.skills) / totalWeight)
        : 0;

    /*
     * What this row costs today, measured against evidencing it fully.
     *
     * `pointsAvailable` is the *recoverable* part and is legitimately 0 for a
     * missing requirement — you cannot write your way into experience you have
     * not had. But it was the only figure the row carried, so the analysis told
     * every reader that the requirements they most obviously fail were worth
     * nothing. The cost and the remedy are different questions and now have
     * different numbers.
     */
    const pointsLost =
      totalWeight > 0
        ? tenth(((MATCH_CREDIT.strong - creditNow) * weight * 100 * WEIGHTS.skills) / totalWeight)
        : 0;

    return {
      skill: requirement.label,
      canonical: requirement.canonical,
      importance: requirement.importance,
      ...(requirement.facets?.length ? { facets: requirement.facets } : {}),
      evidence,
      match: strength,
      requirement: listingRef(requirement.evidence, requirement.importance),
      candidateEvidence: proof,
      relatedEvidence: related,
      assessment: assessment ?? ASSESSMENT[strength],
      ...(involvement ? { involvement } : {}),
      gap: gapFor(strength, requirement.label, involvement),
      strengthNow: STRENGTH_NOW[strength],
      strengthPotential: notYours ? STRENGTH_NOW[strength] : STRENGTH_POTENTIAL[strength],
      pointsAvailable: Math.max(0, pointsAvailable),
      pointsLost: Math.max(0, pointsLost),
      effortMinutes: effortFor(strength, requirement.label, involvement),
      contributions: contributionsFor(strength, requirement.importance, related),
      advice: adviceFor(strength, requirement.label, requirement.importance, cv, proof, related, involvement),
    };
  });

  let earned = 0;
  let possible = 0;
  for (const row of rows) {
    const weight = IMPORTANCE_WEIGHT[row.importance];
    possible += weight;
    earned += weight * MATCH_CREDIT[row.match];
  }

  const score = possible > 0 ? (earned / possible) * 100 : 50;
  const requiredRows = rows.filter((row) => row.importance === "required");
  const requiredMet = requiredRows.filter((row) => row.match === "strong").length;

  return {
    score,
    rows: rows.sort((a, b) => {
      if (a.importance !== b.importance) return a.importance === "required" ? -1 : 1;
      const order: MatchStrength[] = ["missing", "needs-evidence", "weak", "partial", "strong"];
      return order.indexOf(a.match) - order.indexOf(b.match);
    }),
    rationale: !rows.length
      ? // No assessable requirement means no measurement. The phrase "scored
        // neutrally" is what marks the dimension unassessed downstream, so the
        // 50 above is imputed rather than presented as a finding.
        "The listing names no requirement a CV could evidence, so skills are scored neutrally. Paste a listing with a requirements section for a measured result."
      : requiredRows.length
        ? `Your CV proves ${requiredMet} of the ${requiredRows.length} skill${requiredRows.length === 1 ? "" : "s"} this job requires. We also checked ${rows.length - requiredRows.length} nice-to-have${rows.length - requiredRows.length === 1 ? "" : "s"}.`
        : `The listing did not separate required from preferred skills, so all ${rows.length} detected skills were weighted equally.`,
    detail: rows
      .filter((row) => row.match !== "strong")
      .slice(0, 4)
      .map((row) => `${row.skill}: ${row.evidence}`),
  };
}

/**
 * How much of a CV's history is relevant to *this* listing.
 *
 * ## The defect this fixes
 *
 * The experience dimension counted years and nothing else, under the label
 * "Relevant experience", and it carries a quarter of the score. Measured on a
 * backend listing: a marketing manager with 8.5 years scored **94**, while a
 * backend developer with 6.8 years scored **87** — and the sentence beneath
 * read "You have 8.5 years against a 6+ year requirement", which is a claim
 * about relevant years that nothing had checked. The career changer beat the
 * backend developer on the whole application.
 *
 * Relevance is derived from evidence already gathered rather than guessed: the
 * share of the listing's own requirements the CV evidences at all. A CV
 * evidencing none of what the listing asks for is not bringing those years to
 * this role, whatever the total says.
 *
 * The floor is deliberately not zero. Years of professional work carry
 * transferable value even across a change of field, and zeroing them would
 * punish career changers for the one thing they do have. What it must not do is
 * count them as *relevant* years.
 */
function relevanceFactor(rows: SkillMatchRow[]): number {
  const required = rows.filter((row) => row.importance === "required");
  const pool = required.length ? required : rows;
  if (!pool.length) return 1;

  const evidenced = pool.filter((row) => row.match !== "missing").length;
  const share = evidenced / pool.length;
  // 0.45 at no overlap, 1.0 at full overlap.
  return 0.45 + 0.55 * share;
}

function scoreExperience(job: ParsedJob, cv: ParsedCv, rows: SkillMatchRow[]) {
  const relevance = relevanceFactor(rows);
  const rawYears = cv.totalYears;
  /*
   * Reported to one decimal, like the raw figure, so the two are comparable —
   * and always stated alongside the total, never in place of it. A reader must
   * be able to see both what they have and what this listing can use.
   */
  const years = Math.round(rawYears * relevance * 10) / 10;
  const discounted = years < rawYears - 0.05;
  const min = job.minYears;
  const max = job.maxYears;

  /** Appended wherever a years figure is quoted, when it has been discounted. */
  const relevanceNote = discounted
    ? ` Not all of it counts here. Your CV covers ${rows.filter((r) => r.importance === "required" && r.match !== "missing").length} of the ${rows.filter((r) => r.importance === "required").length} must-haves, so ${years} of your ${rawYears} years count toward this job.`
    : "";

  /*
   * No dated roles is not zero years.
   *
   * A CV the parser could not read into roles — no dates, or dates in a form
   * it does not recognise — scored "0 years against a 7+ year requirement"
   * and lost most of a quarter of the total for it. That is a claim about the
   * candidate made from a parsing failure. The honest reading is that
   * experience could not be determined; the CV warnings say what to fix.
   */
  if (!cv.roles.length) {
    return {
      score: 60,
      rationale:
        "We could not work out your experience: none of the jobs in your CV have dates, so this part is scored neutrally. Add a date range to each job — “Jan 2019 – Present” — and we can measure it.",
      detail: ["No jobs with dates found in your CV."],
    };
  }

  if (min === null) {
    return {
      score: Math.round(68 * relevance + 68 * (1 - relevance) * 0.6),
      rationale: `This job does not say how many years it wants, so this part is scored neutrally against your ${rawYears} years.${relevanceNote}`,
      detail: ["This job does not say how many years it wants."],
    };
  }

  let score: number;
  let rationale: string;

  if (years >= min) {
    // Meeting the bar is most of the value; being far above it adds little and
    // can even read as overqualified against a stated ceiling.
    const surplus = years - min;
    const overshoot = max !== null && years > max ? years - max : 0;
    score = clamp(84 + Math.min(surplus, 3) * 4 - overshoot * 5, 40, 100);
    rationale =
      overshoot > 0
        ? `You have ${rawYears} years and the job asks for ${min}–${max}. Having more is rarely a problem, but expect questions about seniority and scope.${relevanceNote}`
        : `The job asks for ${min}+ years and you have ${rawYears}.${relevanceNote}`;
  } else {
    const shortfall = min - years;
    score = clamp(80 - shortfall * 18, 8, 78);
    rationale = discounted
      ? `The job asks for ${min}+ years. You have ${rawYears} in total, but only ${years} of them count toward this job.${relevanceNote}`
      : `The job asks for ${min}+ years and you have ${rawYears} — ${shortfall.toFixed(1)} short.`;
  }

  const detail = [
    `${cv.roles.length} job${cv.roles.length === 1 ? "" : "s"} with dates in your CV, ${rawYears} years in total.`,
    ...(discounted
      ? [`${years} of those years count toward this job, based on what it asks for.`]
      : []),
  ];
  if (cv.roles[0]) {
    detail.push(`Your most recent job: ${cv.roles[0].title} at ${cv.roles[0].company}.`);
  }
  return { score, rationale, detail };
}

function scoreResponsibility(job: ParsedJob, cv: ParsedCv) {
  const bullets = cv.roles.flatMap((role) => role.bullets);
  if (!job.responsibilities.length || !bullets.length) {
    return {
      score: 60,
      rationale:
        "Not enough structured detail on one side to compare responsibilities directly, so this is scored neutrally.",
      detail: [],
    };
  }

  const cvCanonicals = new Set(cv.skills.map((skill) => skill.canonical));
  const matched: { responsibility: string; bullet: string }[] = [];
  let hits = 0;

  for (const responsibility of job.responsibilities) {
    const lower = responsibility.toLowerCase();

    const skillOverlap = [...cvCanonicals].some((canonical) => {
      const definition = getSkill(canonical);
      if (!definition) return false;
      return (
        lower.includes(definition.label.toLowerCase()) ||
        definition.aliases.some((alias) => lower.includes(alias))
      );
    });

    /*
     * Verb-level overlap, matched on whole words rather than substrings.
     *
     * ## What this was doing
     *
     * `bullet.toLowerCase().includes(verb.slice(0, 5))` — a five-character
     * substring test with no word boundary, in both directions:
     *
     *   false positive  "Own service reliability end to end" matched a
     *                   marketing bullet reading "owned and earned channels",
     *                   because "own" appears inside "owned and earned".
     *   false negative  "build" never matched "Built features…", because
     *                   `"built".includes("build")` is false.
     *
     * Measured on a backend listing, that pair of errors ran exactly backwards:
     * a marketing manager scored 30 on responsibility overlap and a backend
     * developer whose bullets describe migrating services scored 0.
     *
     * Whole-word matching on a shared stem fixes both, and the irregular forms
     * are listed because no suffix rule turns "built" into "build".
     */
    const verbs =
      lower.match(
        /\b(build|design|own|lead|scale|migrate|operate|ship|partner|mentor|review|debug|automate|optimi[sz]e|architect|maintain|improve|reduce|cut|increase|define|deliver|instrument|monitor|support)\w*/g,
      ) ?? [];
    const verbOverlap = verbs.some((verb) => {
      const root = stemToken(verb);
      const forms = new Set([root, ...(IRREGULAR_VERBS[root] ?? [])]);
      return bullets.some((bullet) =>
        bullet
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .some((word) => word.length > 2 && forms.has(stemToken(word))),
      );
    });

    /*
     * Subject overlap — the thing this whole function was missing.
     *
     * Matching on verbs alone, "Design and operate streaming pipelines" failed
     * against "Owned the customer events pipeline ingesting 900M events/day",
     * because they share no verb. A human reads those as the same work
     * instantly, and they share the subject: pipeline, events, streaming.
     *
     * Two shared domain nouns is the threshold. One is coincidence — almost
     * every engineering sentence contains "team" or "data".
     */
    const best = bestSubjectOverlap(responsibility, bullets);

    if (skillOverlap || best.shared >= 2) {
      hits += 1;
      matched.push({ responsibility, bullet: best.bullet ?? "" });
    } else if (verbOverlap) {
      // Same activity, unproven subject. Partial credit, as before.
      hits += 0.6;
      matched.push({ responsibility, bullet: best.bullet ?? "" });
    }
  }

  const score = clamp((hits / job.responsibilities.length) * 100, 0, 100);
  return {
    score,
    rationale: `Your CV shows comparable work for ${Math.round(hits)} of the ${job.responsibilities.length} responsibilities the listing describes.`,
    // Quote both sides. "Comparable work found" is worth nothing without the
    // pair that justifies it — the candidate has to be able to disagree.
    detail: matched
      .filter((entry) => entry.bullet)
      .slice(0, 3)
      .map(
        (entry) =>
          `“${truncate(entry.responsibility, 90)}” ← “${truncate(entry.bullet, 90)}”`,
      ),
  };
}

/**
 * Past forms no suffix rule recovers.
 *
 * Keyed by the stem of the present tense, valued with the stems of the forms a
 * CV actually writes. Only the verbs in the responsibility pattern appear here:
 * this is not a general English lexicon, and it should not become one.
 */
const IRREGULAR_VERBS: Record<string, string[]> = {
  build: ["built"],
  lead: ["led"],
  cut: ["cut"],
  ship: ["shipped", "shipp"],
  run: ["ran"],
  own: ["own"],
  rebuild: ["rebuilt"],
};

/**
 * Words too common in engineering prose to carry meaning on their own.
 * Excluded so the two-noun threshold measures subject overlap, not filler.
 */
const SUBJECT_STOPWORDS = new Set([
  "with", "that", "this", "from", "into", "your", "their", "which", "when",
  "will", "have", "across", "using", "including", "other", "team", "teams",
  "work", "working", "role", "company", "engineering", "engineers", "product",
  "products", "business", "technical", "help", "helping", "ensure", "every",
  "high", "well", "more", "most", "also", "them", "they", "over", "under",
  "data", "system", "systems", "service", "services", "new", "used", "use",
]);

/**
 * Reduce a word to a comparable stem.
 *
 * Order matters, and getting it wrong is silent. A single alternation
 * `/(ing|ed|es|s)$/` looks right and is not: "pipelines" matches the `es`
 * branch first and becomes "pipelin", which then fails to match "pipeline"
 * from the CV — so the one pair this whole function exists to catch was missed
 * while the code looked correct.
 *
 * Verb endings come off first, then plurals, and "ss" is protected so
 * "correctness" does not become "correctnes".
 */
function stem(word: string): string {
  let value = word;
  if (value.length > 5 && /(?:ing|ed)$/.test(value)) {
    value = value.replace(/(?:ing|ed)$/, "");
  }
  if (value.endsWith("ies") && value.length > 4) return `${value.slice(0, -3)}y`;
  if (value.endsWith("ss")) return value;
  if (value.endsWith("s") && value.length > 3) return value.slice(0, -1);
  return value;
}

/** Significant subject words in a line: 4+ characters, not filler, stemmed. */
function subjectTerms(line: string): Set<string> {
  const terms = new Set<string>();
  for (const raw of line.toLowerCase().match(/[a-z][a-z-]{3,}/g) ?? []) {
    if (SUBJECT_STOPWORDS.has(raw)) continue;
    terms.add(stem(raw));
  }
  return terms;
}

/** The CV bullet sharing the most subject terms with this responsibility. */
function bestSubjectOverlap(
  responsibility: string,
  bullets: string[],
): { shared: number; bullet: string | null } {
  const wanted = subjectTerms(responsibility);
  let shared = 0;
  let bullet: string | null = null;

  for (const candidate of bullets) {
    const have = subjectTerms(candidate);
    let count = 0;
    for (const term of wanted) if (have.has(term)) count++;
    if (count > shared) {
      shared = count;
      bullet = candidate;
    }
  }
  return { shared, bullet };
}

function scoreSeniority(job: ParsedJob, cv: ParsedCv) {
  if (!job.seniority || !cv.seniority) {
    return {
      score: 65,
      rationale: !job.seniority
        ? "The listing does not state a level, so seniority is scored neutrally."
        : "We could not determine your current level from your CV, so seniority is scored neutrally.",
      detail: [],
    };
  }

  const gap = SENIORITY_RANK[cv.seniority] - SENIORITY_RANK[job.seniority];
  const score =
    gap === 0 ? 100 : gap > 0 ? clamp(94 - (gap - 1) * 14, 45, 94) : clamp(80 + gap * 22, 10, 80);

  const rationale =
    gap === 0
      ? `Your level (${cv.seniority}) matches the level the listing is hiring at (${job.seniority}).`
      : gap > 0
        ? `You are currently ${cv.seniority}, above the ${job.seniority} level advertised. Not disqualifying, but be ready for questions about scope and compensation.`
        : `You are currently ${cv.seniority} against a ${job.seniority} listing — a step up.`;

  return { score, rationale, detail: [] };
}

function scoreIndustry(job: ParsedJob, cv: ParsedCv) {
  if (!job.industry) {
    return {
      score: 65,
      rationale: "The listing does not signal a specific industry, so this is scored neutrally.",
      detail: [],
    };
  }
  const direct = cv.industries.includes(job.industry);
  const anyDomain = cv.industries.length > 0;

  const score = direct ? 100 : anyDomain ? 52 : 38;
  return {
    score,
    rationale: direct
      ? `You have direct ${job.industry.toLowerCase()} experience, which this role sits in.`
      : anyDomain
        ? `This role is in ${job.industry.toLowerCase()}; your background is in ${cv.industries.join(", ").toLowerCase()}. Transferable, but not direct.`
        : `This role is in ${job.industry.toLowerCase()} and we could not detect comparable domain experience in your CV.`,
    detail: cv.industries.map((industry) => `Detected in your CV: ${industry}`),
  };
}

function scoreEducation(job: ParsedJob, cv: ParsedCv) {
  if (!job.education) {
    return {
      score: 75,
      rationale:
        "The listing states no education requirement, so this carries its baseline weight and does not move the score.",
      detail: [],
    };
  }
  const hasDegree = cv.education.length > 0;
  const wantsAdvanced = /master|m\.?s\.?|ph\.?d/i.test(job.education);
  const hasAdvanced = cv.education.some((entry) =>
    /master|m\.?s\.?|ph\.?d|mba/i.test(entry.credential),
  );

  const score = hasDegree ? (wantsAdvanced ? (hasAdvanced ? 100 : 62) : 95) : 45;
  return {
    score,
    rationale: hasDegree
      ? wantsAdvanced && !hasAdvanced
        ? "The listing mentions an advanced degree; your CV shows an undergraduate credential."
        : "Your education meets what the listing describes."
      : "No formal education was detected in your CV, and the listing mentions a degree.",
    detail: cv.education.map(
      (entry) => `${entry.credential}${entry.field ? `, ${entry.field}` : ""} — ${entry.institution}`,
    ),
  };
}

function scoreEvidence(cv: ParsedCv) {
  const { quantifiedRatio, actionVerbRatio, leadershipSignals, scaleSignals, bulletCount } =
    cv.evidence;

  if (!bulletCount) {
    return {
      score: 35,
      rationale:
        "No bullet-style achievements were detected, so there is little for a reviewer to assess beyond job titles.",
      detail: [],
    };
  }

  const score = clamp(
    quantifiedRatio * 55 +
      actionVerbRatio * 25 +
      Math.min(leadershipSignals.length, 3) * 4 +
      Math.min(scaleSignals.length, 3) * 4,
    0,
    100,
  );

  return {
    score,
    rationale: `${Math.round(quantifiedRatio * 100)}% of your ${bulletCount} achievement lines contain a measurable outcome, and ${Math.round(actionVerbRatio * 100)}% open with a concrete action.`,
    detail: [
      ...scaleSignals.slice(0, 2).map((signal) => `Scale signal: “${truncate(signal, 120)}”`),
      ...leadershipSignals
        .slice(0, 2)
        .map((signal) => `Ownership signal: “${truncate(signal, 120)}”`),
    ],
  };
}

/**
 * Score one CV against one listing.
 *
 * `options` is the gap simulator's "what if" (src/lib/gap-simulator.ts):
 * requirements taken as shown, and classifications reused between re-scores.
 * Every real X-Ray calls this without it.
 */
export function scoreApplication(job: ParsedJob, cv: ParsedCv, options?: ScoringOptions): ScoreBreakdown {
  const skills = scoreSkills(job, cv, options);
  // Experience is scored *after* skills because relevance is derived from the
  // requirement rows: years only count as relevant years against a listing this
  // CV demonstrably overlaps with.
  const experience = scoreExperience(job, cv, skills.rows);
  const responsibility = scoreResponsibility(job, cv);
  const seniority = scoreSeniority(job, cv);
  const industry = scoreIndustry(job, cv);
  const education = scoreEducation(job, cv);
  const evidence = scoreEvidence(cv);

  const raw: Record<DimensionKey, { score: number; rationale: string; detail: string[] }> = {
    skills,
    experience,
    responsibility,
    seniority,
    industry,
    education,
    evidence,
  };

  const dimensions: DimensionScore[] = DIMENSIONS.map((config) => ({
    key: config.key,
    label: config.label,
    weight: config.weight,
    score: Math.round(raw[config.key].score),
    rationale: raw[config.key].rationale,
    detail: raw[config.key].detail,
    /*
     * A dimension that says it scored something "neutrally" did not assess it.
     *
     * Reading the scorer's own words is deliberate: the alternative is a second
     * flag every scorer has to remember to set, which drifts. The phrase is the
     * one each scorer already uses when it has nothing to go on, and a scorer
     * that stops using it is a scorer that has started measuring something.
     */
    assessed: !/scored neutrally|could not determine|carries its baseline/i.test(
      raw[config.key].rationale,
    ),
  }));

  /*
   * A dimension that was not assessed must not move the score.
   *
   * ## The defect
   *
   * Unassessed dimensions carried a fixed neutral figure — seniority scored 65
   * when a level could not be determined and 36 when it was determined to be
   * junior. The same candidate scored higher by having a CV the parser could
   * not read, and on the measured pair a marketing manager beat a backend
   * developer on a backend listing partly on that difference.
   *
   * ## Why not simply drop them
   *
   * Excluding an unassessed dimension and renormalising the rest is the obvious
   * fix and it is exploitable in the other direction: a junior candidate would
   * raise their score by obscuring their level, because the dimension they were
   * losing on would vanish from the arithmetic.
   *
   * ## What this does instead
   *
   * An unassessed dimension is imputed to the weighted average of the ones that
   * *were* assessed. Its contribution is then exactly neutral — including it
   * changes the total by nothing at all — so it can neither reward nor punish,
   * and there is no incentive in either direction. The weighted sum still
   * reconstructs the headline exactly, which is what the appendix promises, and
   * `assessed: false` lets the interface say so rather than printing an imputed
   * number as if it had been measured.
   */
  const assessed = dimensions.filter((dimension) => dimension.assessed);
  const assessedWeight = assessed.reduce((total, dimension) => total + dimension.weight, 0);
  const assessedAverage =
    assessedWeight > 0
      ? assessed.reduce((total, d) => total + d.score * d.weight, 0) / assessedWeight
      : 50;

  for (const dimension of dimensions) {
    if (!dimension.assessed) dimension.score = Math.round(assessedAverage);
  }

  const score = Math.round(
    dimensions.reduce((total, dimension) => total + dimension.score * dimension.weight, 0),
  );

  const strengths = buildStrengths(dimensions, skills.rows, cv);
  const gaps = buildGaps(dimensions, skills.rows);

  return { score, dimensions, skillRows: skills.rows, strengths, gaps };
}

/** Cut on a word boundary so quoted evidence never ends mid-word. */
function truncate(value: string, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  const cut = trimmed.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[,.;:]$/, "")}…`;
}

/** "A", "A and B", "A, B and C" — reads as prose rather than a data dump. */
function list(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function buildStrengths(
  dimensions: DimensionScore[],
  rows: SkillMatchRow[],
  cv: ParsedCv,
): string[] {
  const out: string[] = [];
  const strongSkills = rows.filter((row) => row.match === "strong").map((row) => row.skill);
  if (strongSkills.length) {
    const named = list(strongSkills.slice(0, 4));
    const extra = strongSkills.length > 4 ? `, and ${strongSkills.length - 4} more` : "";
    out.push(`Strong, evidenced coverage of ${named}${extra}.`);
  }
  for (const dimension of dimensions.filter((d) => d.score >= 80).slice(0, 3)) {
    out.push(dimension.rationale);
  }
  if (cv.evidence.scaleSignals.length) {
    out.push(
      `Your CV states real scale, which most applications do not: “${truncate(cv.evidence.scaleSignals[0], 120)}”`,
    );
  }
  return out.slice(0, 5);
}

function buildGaps(dimensions: DimensionScore[], rows: SkillMatchRow[]): string[] {
  const out: string[] = [];
  const missingRequired = rows.filter(
    (row) => row.importance === "required" && row.match === "missing" && !row.involvement,
  );
  if (missingRequired.length) {
    const names = list(missingRequired.map((row) => row.skill));
    out.push(
      missingRequired.length === 1
        ? `${names} is a stated requirement and is absent from your CV entirely.`
        : `${names} are stated requirements and are absent from your CV entirely.`,
    );
  }
  // On the CV, but not finished or no longer valid: not "absent entirely".
  const notYet = rows.filter(
    (row) => row.importance === "required" && (row.involvement === "in-progress" || row.involvement === "lapsed"),
  );
  if (notYet.length) {
    const names = list(notYet.map((row) => row.skill));
    out.push(
      notYet.length === 1
        ? `${names} is on your CV, but not finished or no longer valid, so it does not count yet.`
        : `${names} are on your CV, but not finished or no longer valid, so they do not count yet.`,
    );
  }

  const unproven = rows.filter((row) => row.match === "needs-evidence");
  if (unproven.length) {
    const names = list(unproven.map((row) => row.skill));
    out.push(
      `${names} ${unproven.length === 1 ? "appears" : "appear"} only in your skills list, with nothing in your roles to back ${unproven.length === 1 ? "it" : "them"} up.`,
    );
  }
  /*
   * Dimension rationales are descriptions, not gaps.
   *
   * This used to push `dimension.rationale` verbatim for the three lowest
   * dimensions, which produced entries like "1 of 3 required skills is strongly
   * evidenced, and 2 preferred skills were also assessed" under a heading
   * saying "Holding you back". That is a statistic. It does not say what is
   * wrong, and a reader cannot act on it — worse, "50% of your lines contain a
   * measurable outcome" reads as neutral or even good.
   *
   * A gap has to name the shortfall and why it costs something *here*.
   */
  for (const dimension of [...dimensions].sort((a, b) => a.score - b.score)) {
    if (out.length >= 4 || dimension.score >= 62) break;
    const stated = gapFromDimension(dimension);
    if (stated) out.push(stated);
  }
  return out.slice(0, 5);
}

/**
 * Turn a weak dimension into a stated shortfall.
 *
 * Returns null for dimensions that are low but carry no actionable gap — a
 * neutral fallback score is not evidence of a problem, and reporting it as one
 * would be inventing a finding.
 */
function gapFromDimension(dimension: DimensionScore): string | null {
  const weight = Math.round(dimension.weight * 100);

  switch (dimension.key) {
    case "responsibility":
      return `Most of what this role does day to day is not evidenced anywhere in your CV — the responsibility match is ${dimension.score}/100, and it carries ${weight}% of the score.`;
    case "evidence":
      return `Your achievements read as duties rather than outcomes. Evidence quality scores ${dimension.score}/100, which is what a reviewer skims for first.`;
    case "skills":
      return `The required skills are only partly evidenced — ${dimension.score}/100 on the heaviest dimension in the score at ${weight}%.`;
    case "experience":
      return `You are short of the experience this listing asks for, which is ${weight}% of the score.`;
    case "seniority":
      return `This listing is pitched above your current level, so expect scope and autonomy questions.`;
    case "industry":
      return `Your background sits in a different domain from this role, which is ${weight}% of the score.`;
    case "education":
      // Education is rarely a real blocker and the rationale already says so.
      return null;
    default:
      return null;
  }
}

/* ------------------------------------------------------- Improvements --- */

interface ImprovementSeed {
  dimension: DimensionKey;
  title: string;
  /**
   * The `canonical` of the requirement row this seed was built from, when it
   * was built from one. See the note on `Improvement.requirement`.
   */
  requirement?: string | null;
  /** The exact CV section or requirement this applies to. */
  where: string;
  /** The candidate's current wording, when a specific line is being changed. */
  current: EvidenceRef | null;
  why: string;
  action: string;
  /** Quotes backing `why` — the source trail shown under the recommendation. */
  evidence: EvidenceRef[];
  effortMinutes: number;
  /** Realistic score this dimension could reach after the change. */
  achievable: (current: number) => number;
  /**
   * The requirement rows this seed actually addresses.
   *
   * Used to cap what it may claim. Without it a recommendation could promise
   * more than the rows it covers can recover — and did: *"Decide how to handle
   * the data modelling gap"* claimed **+8 points** for a requirement whose own
   * row reports **0 recoverable**, because no rewrite creates experience. The
   * plan was contradicting the engine's central honesty rule on its most
   * prominent surface.
   *
   * Empty means the seed is not about specific requirements — quantifying
   * bullets, mirroring responsibilities, domain framing — and its dimension
   * claim stands on its own.
   */
  covers?: SkillMatchRow[];
  applicable: boolean;
}

/**
 * Recommendations.
 *
 * Every seed here is constructed from something the candidate or the employer
 * literally wrote — a bullet, a requirement line, a responsibility. A seed that
 * cannot find its evidence marks itself inapplicable rather than falling back
 * to a generic phrasing, which is why several of these carry `Boolean(x)`
 * guards on lines they quote. Generic career advice is the failure mode this
 * whole function exists to prevent.
 */
export function buildImprovements(
  job: ParsedJob,
  cv: ParsedCv,
  breakdown: ScoreBreakdown,
): Improvement[] {
  const byKey = new Map(breakdown.dimensions.map((dimension) => [dimension.key, dimension]));
  const rows = breakdown.skillRows;
  const unproven = rows.filter((row) => row.match === "needs-evidence");
  // "Add a second example" is the wrong step for a line that says you only
  // helped: the row's own advice asks for your part instead.
  const partial = rows.filter((row) => row.match === "partial" && row.importance === "required" && !row.involvement);
  // An unfinished or expired qualification is in the CV; "no evidence
  // anywhere" would be untrue. Its row carries its own advice.
  const missingRequired = rows.filter(
    (row) => row.importance === "required" && row.match === "missing" && !row.involvement,
  );

  /* --- The specific lines each recommendation will point at --- */

  // The most relevant unquantified bullet: longest, in the most recent role,
  // with no figure in it. That is the one worth the candidate's first edit.
  const unquantified = cv.roles
    .flatMap((role) =>
      role.bullets.map((bullet) => ({ role, bullet })),
    )
    .filter(({ bullet }) => !/\d/.test(bullet) && bullet.length > 35)
    .sort((a, b) => b.bullet.length - a.bullet.length)[0];

  // A bullet that describes participation rather than ownership. Matching the
  // opener is what lets the advice quote the exact phrase to replace.
  const weakOpener = cv.roles
    .flatMap((role) => role.bullets)
    .find((bullet) =>
      /^(worked on|helped|assisted|responsible for|involved in|participated|contributed to|part of)\b/i.test(
        bullet.trim(),
      ),
    );

  const unmatchedResponsibility = job.responsibilities.find((responsibility) => {
    const words = responsibility
      .toLowerCase()
      .split(/\W+/)
      .filter((word) => word.length > 5);
    const cvText = cv.roles
      .flatMap((role) => role.bullets)
      .join(" ")
      .toLowerCase();
    const overlap = words.filter((word) => cvText.includes(word)).length;
    return words.length > 0 && overlap / words.length < 0.3;
  });

  const topUnproven = unproven[0];
  const relocationTarget = topUnproven
    ? bestRelocationTarget(cv, topUnproven.skill)
    : null;
  const topPartial = partial[0];
  const topMissing = missingRequired[0];

  const seeds: ImprovementSeed[] = [
    {
      dimension: "evidence",
      title: unquantified
        ? `Put a number on “${truncate(unquantified.bullet, 46)}”`
        : "Put numbers on your strongest bullets",
      where: unquantified
        ? `${unquantified.role.title}, ${unquantified.role.company}`
        : "Experience section",
      current: unquantified ? cvRef(cv, unquantified.bullet) : null,
      why: `${cv.evidence.quantifiedCount} of your ${cv.evidence.bulletCount} experience bullets contain a figure (${Math.round(cv.evidence.quantifiedRatio * 100)}%). This listing asks for “${truncate(job.responsibilities[0] ?? job.title, 70)}”, and a reviewer calibrates scope from numbers before they read prose.`,
      action: unquantified
        ? `Rewrite this line with the actual result — latency, throughput, cost, users, or team size. Only use a figure you could defend in the interview; if you cannot remember the number, give the order of magnitude rather than inventing a precise one.`
        : "Add one hard figure to each of your three most relevant bullets, using only numbers you could defend under questioning.",
      evidence: unquantified ? [cvRef(cv, unquantified.bullet)] : [],
      effortMinutes: 10,
      achievable: (current) => Math.min(92, current + 34),
      applicable: cv.evidence.quantifiedRatio < 0.55 && cv.evidence.bulletCount > 0,
    },
    {
      dimension: "skills",
      title: `Move ${topUnproven?.skill ?? "a claimed skill"} out of your skills list and into a role`,
      requirement: topUnproven?.canonical ?? null,
      where: relocationTarget?.locator ?? "Skills section",
      current: relocationTarget,
      why: `The listing states “${truncate(topUnproven?.requirement.quote ?? "", 90)}”. ${list(unproven.map((row) => row.skill))} ${unproven.length === 1 ? "appears" : "appear"} in your skills section only — no role bullet demonstrates ${unproven.length === 1 ? "it" : "them"}. A skills list is a claim; a role bullet is evidence, and screening weights the two very differently.`,
      action: relocationTarget
        ? `If you genuinely used ${topUnproven?.skill} on the work described in “${truncate(relocationTarget.quote, 70)}”, rewrite that bullet to say so — name the specific services or components you used and the scale they ran at. If you did not use it there, find the role where you did. If there is no such role, leave it in the skills list rather than implying production use.`
        : `Move ${topUnproven?.skill} into the role where you actually used it, naming the system, its scale, and what changed. If no role used it, leave it as a skills-list entry.`,
      evidence: [
        ...(topUnproven ? [topUnproven.requirement] : []),
        ...(relocationTarget ? [relocationTarget] : []),
      ],
      effortMinutes: 15,
      achievable: (current) => Math.min(94, current + 12 * Math.min(unproven.length, 3)),
      // Titled after one requirement, so it may claim only that one's value.
      // The other unproven rows each surface as their own finding.
      covers: topUnproven ? [topUnproven] : [],
      applicable: unproven.length > 0,
    },
    {
      dimension: "skills",
      title: `Add a second ${topPartial?.skill ?? "core skill"} example`,
      requirement: topPartial?.canonical ?? null,
      where: topPartial?.candidateEvidence[0]?.locator ?? "Experience section",
      current: topPartial?.candidateEvidence[0] ?? null,
      why: `${topPartial?.skill} is required here — the listing says “${truncate(topPartial?.requirement.quote ?? "", 90)}”. Your CV evidences it exactly once, in “${truncate(topPartial?.candidateEvidence[0]?.quote ?? "", 80)}”, which reads as exposure rather than depth.`,
      /*
       * Names the skill and quotes the line it already has.
       *
       * This read "Add a second example from a different role or project…" —
       * true of any requirement, on any CV, in any industry. It was the one
       * recommendation in the set that a reader could not act on without first
       * working out what it was about, and it is exactly the shape of advice
       * this product exists to replace.
       */
      action: topPartial
        ? `${topPartial.skill} appears once in your CV, in “${truncate(topPartial.candidateEvidence[0]?.quote ?? "", 80)}” (${topPartial.candidateEvidence[0]?.locator ?? "your CV"}). Add a second example from different work — ideally one where the decision was yours. One mention reads as having been near it; two reads as knowing it.`
        : "Add a second example of this skill from a different role or project, ideally one where you made the design decision rather than executed someone else's.",
      evidence: [
        ...(topPartial ? [topPartial.requirement] : []),
        ...(topPartial?.candidateEvidence.slice(0, 1) ?? []),
      ],
      effortMinutes: 20,
      achievable: (current) => Math.min(92, current + 8),
      covers: topPartial ? [topPartial] : [],
      applicable: partial.length > 0 && Boolean(topPartial?.candidateEvidence[0]),
    },
    {
      dimension: "responsibility",
      title: unmatchedResponsibility
        ? `Show you have done: “${truncate(unmatchedResponsibility, 46)}”`
        : "Use this job's own words for the work you have done",
      where: "Experience section",
      current: null,
      why: unmatchedResponsibility
        ? `This job lists ${job.responsibilities.length} things you would be responsible for. For this one — “${truncate(unmatchedResponsibility, 110)}” — nothing in your CV shows comparable work. Screening is often a literal comparison of those two lists.`
        : `This job lists ${job.responsibilities.length} things you would be responsible for, and your CV shows comparable work for only some of them.`,
      action: unmatchedResponsibility
        ? `If you have done this kind of work, describe it in their words rather than your old team's. If you have not, do not invent it — move your closest real work up instead, so this is visibly the only gap.`
        : "Describe what you already did using this job's own words. Do not invent work — re-describe real work in their terms.",
      evidence: unmatchedResponsibility
        ? [{ source: "listing", quote: unmatchedResponsibility, locator: "Responsibilities" }]
        : [],
      effortMinutes: 25,
      achievable: (current) => Math.min(88, current + 26),
      applicable: (byKey.get("responsibility")?.score ?? 100) < 70 && job.responsibilities.length > 0,
    },
    {
      dimension: "industry",
      title: `Make your ${job.industry ?? "domain"} exposure explicit`,
      where: cv.roles[0] ? `${cv.roles[0].title}, ${cv.roles[0].company}` : "Experience section",
      current: null,
      why: `The listing reads as ${job.industry}${job.industryEvidence ? ` — “${truncate(job.industryEvidence, 100)}”` : ""}. Your CV signals ${cv.industries.length ? list(cv.industries) : "no comparable domain"}. The underlying engineering may transfer, but domain framing is often what gets a CV past a first pass.`,
      action: `Add one line to ${cv.roles[0] ? `${cv.roles[0].title}, ${cv.roles[0].company}` : "your most recent role"} naming the closest ${job.industry?.toLowerCase() ?? "domain"} problem you have actually solved — the constraint that made it hard, the reliability or compliance bar you worked to, and who depended on it. If you have never worked in this domain, do not imply that you have; lean on the transferable constraint instead.`,
      evidence: job.industryEvidence
        ? [{ source: "listing", quote: job.industryEvidence, locator: "Listing text" }]
        : [],
      effortMinutes: 15,
      achievable: (current) => Math.min(72, current + 24),
      applicable:
        (byKey.get("industry")?.score ?? 100) < 60 &&
        Boolean(job.industry) &&
        Boolean(job.industryEvidence),
    },
    {
      dimension: "skills",
      title: `Decide how to handle the ${topMissing?.skill ?? "missing requirement"} gap`,
      requirement: topMissing?.canonical ?? null,
      where: "Cover note, or the role where you have closest experience",
      current: null,
      why: `The listing states “${truncate(topMissing?.requirement.quote ?? "", 90)}”. ${list(missingRequired.map((row) => row.skill))} ${missingRequired.length === 1 ? "is a stated requirement with no evidence" : "are stated requirements with no evidence"} anywhere in your CV — not in a role, a project, or your skills list.`,
      action: `If you have used ${topMissing?.skill} at all — a migration, an on-call rotation, a side project — name it with specifics. If you have not, do not claim it. Address it directly in your cover note instead: naming a gap you are aware of costs far less than being caught unaware of it in a screen.`,
      evidence: topMissing ? [topMissing.requirement] : [],
      effortMinutes: 10,
      achievable: (current) => Math.min(90, current + 14 * Math.min(missingRequired.length, 2)),
      // Same rule: the claim matches the requirement the title names.
      covers: topMissing ? [topMissing] : [],
      applicable: missingRequired.length > 0,
    },
    {
      /*
       * Only applicable when there is a line to quote.
       *
       * This seed used to carry a fallback for the case where no bullet opens
       * with a participation verb — "Show ownership, not participation", with
       * no location, no quote and nothing to point at. That is precisely the
       * generic advice the whole file exists to avoid, and on a CV with no
       * dated roles it was the *only* recommendation produced.
       *
       * If there is no weak opener to rewrite, there is nothing specific to
       * say here, and saying nothing is correct.
       */
      dimension: "evidence",
      title: `Replace “${truncate(weakOpener?.trim().split(/\s+/).slice(0, 3).join(" ") ?? "", 30)}” with what you owned`,
      where: weakOpener ? locateInCv(cv, weakOpener) : "Experience section",
      current: weakOpener ? cvRef(cv, weakOpener) : null,
      why: `This line opens with “${weakOpener?.trim().split(/\s+/).slice(0, 2).join(" ") ?? ""}”, which describes involvement without saying what you decided. The listing is hiring at ${job.seniority ?? "this"} level, where reviewers look for evidence you drove work rather than contributed to it.`,
      action: `Rewrite it to name the decision: what you chose, what you rejected, and why that was right under your constraints. "Chose X over Y because Z" carries far more signal than "${weakOpener?.trim().split(/\s+/).slice(0, 2).join(" ") ?? ""} X" — and only you can supply the reasoning, which is exactly why it reads as credible.`,
      evidence: weakOpener ? [cvRef(cv, weakOpener)] : [],
      effortMinutes: 10,
      achievable: (current) => Math.min(88, current + 20),
      applicable: Boolean(weakOpener),
    },
  ];

  const applicable = seeds.filter((seed) => seed.applicable);

  const improvements = applicable
    .map((seed) => {
      const dimension = byKey.get(seed.dimension)!;
      const target = clamp(seed.achievable(dimension.score), dimension.score, 100);
      let gain = (target - dimension.score) * WEIGHTS[seed.dimension];

      /*
       * A recommendation may not promise more than its own rows can recover.
       *
       * `achievable` is a *dimension*-level estimate, and it was published as
       * the value of one named requirement. That produced the plan's worst
       * contradiction: "Decide how to handle the data modelling gap — +8
       * points", sitting a scroll away from a row stating that data modelling
       * is missing and **0 points are recoverable**, because no rewrite creates
       * experience you have not had.
       *
       * Capping at the sum of the covered rows' `pointsAvailable` makes the two
       * agree by construction. It has a second effect worth stating plainly: a
       * seed covering only missing requirements now caps at zero and drops out
       * of the scored plan entirely — which is right. "What to change first,
       * ordered by value per minute" is no place for something with no value
       * per minute. The advice itself survives on the requirement's own row,
       * where it belongs, and the row still reports what it costs.
       */
      if (seed.covers?.length) {
        const recoverable = seed.covers.reduce((sum, row) => sum + row.pointsAvailable, 0);
        gain = Math.min(gain, recoverable);
      }

      return { seed, gain };
    })
    .filter((entry) => entry.gain >= 0.5)
    // Ranked by impact per minute, not raw impact: a 3-point change that takes
    // ten minutes should outrank a 4-point change that takes an hour.
    .sort((a, b) => b.gain / b.seed.effortMinutes - a.gain / a.seed.effortMinutes)
    .slice(0, 5);

  // Deltas are reported cumulatively so the list reads as a plan, not as a set
  // of independent claims that would double-count if all were applied.
  let running = breakdown.score;
  return improvements.map((entry, index) => {
    const from = Math.round(running);
    const to = Math.round(Math.min(97, running + entry.gain));
    running = to;
    return {
      rank: index + 1,
      title: entry.seed.title,
      // Identity, not a guess — see the note on `Improvement.requirement`.
      requirement: entry.seed.requirement ?? null,
      where: entry.seed.where,
      current: entry.seed.current,
      why: entry.seed.why,
      action: entry.seed.action,
      evidence: entry.seed.evidence,
      from,
      to,
      delta: to - from,
      effortMinutes: entry.seed.effortMinutes,
      dimension: entry.seed.dimension,
    };
  });
}

/* --------------------------------------------------------- Positioning --- */

/**
 * Generate the modelled candidate cloud.
 *
 * These are synthesised profiles, not applicants — we have no access to any
 * company's applicant pool, and the UI is explicit about that. The cloud exists
 * to give the candidate's own position a frame of reference.
 *
 * Deterministic for a given seed so a result never changes between renders.
 */
export function modelCohort(
  seed: string,
  score: number,
  roleFit: number,
  count = 46,
): CohortPoint[] {
  const random = seededRandom(seed);
  const cohort: CohortPoint[] = [];

  for (let i = 0; i < count; i++) {
    // Box–Muller for a believable normal cloud rather than uniform scatter.
    const u1 = Math.max(random(), 1e-6);
    const u2 = random();
    const radius = Math.sqrt(-2 * Math.log(u1));
    const gx = radius * Math.cos(2 * Math.PI * u2);
    const gy = radius * Math.sin(2 * Math.PI * u2);

    // Strength and fit correlate — strong candidates tend to be strong on both.
    const x = clamp(56 + gx * 15, 8, 98);
    const y = clamp(54 + (gx * 0.55 + gy * 0.85) * 16, 8, 98);

    const combined = x * 0.55 + y * 0.45;
    const mine = score * 0.55 + roleFit * 0.45;
    cohort.push({
      x: Math.round(x),
      y: Math.round(y),
      tier: combined > mine + 6 ? "stronger" : combined < mine - 6 ? "weaker" : "comparable",
    });
  }
  return cohort;
}

export function buildPositioning(
  job: ParsedJob,
  breakdown: ScoreBreakdown,
  seed: string,
): Positioning {
  const byKey = new Map(breakdown.dimensions.map((dimension) => [dimension.key, dimension.score]));

  // Role fit is the "does this person do this job" axis: skills, responsibility
  // and level. Overall strength is the full weighted score.
  const roleFit = Math.round(
    (byKey.get("skills")! * 0.5 +
      byKey.get("responsibility")! * 0.3 +
      byKey.get("seniority")! * 0.2),
  );

  const cohort = modelCohort(`${seed}:${job.title}:${job.company}`, breakdown.score, roleFit);
  const percentile = percentileFor(breakdown.score);

  const separators = [...breakdown.dimensions]
    .filter((dimension) => dimension.score < 78)
    // Rank by how much weighted score is actually sitting on the table.
    .sort((a, b) => b.weight * (78 - b.score) - a.weight * (78 - a.score))
    .slice(0, 3)
    .map((dimension) => ({
      title: separatorTitle(dimension.key),
      detail: dimension.rationale,
      dimension: dimension.key,
    }));

  // The competitive zone starts at the modelled threshold score, so express it
  // in the same units as the candidate's own percentile — "you are 8 points
  // above the line" is actionable in a way that "68 / 66" never is.
  const threshold = { x: 68, y: 66 };
  const thresholdPercentile = percentileFor(threshold.x);

  const ranked = [...breakdown.dimensions].sort((a, b) => b.score - a.score);
  const asSummary = (dimension: DimensionScore) => ({
    key: dimension.key,
    label: dimension.label,
    score: Math.round(dimension.score),
  });

  return {
    you: { x: breakdown.score, y: roleFit },
    cohort,
    threshold,
    percentile,
    thresholdPercentile,
    percentileGap: percentile - thresholdPercentile,
    strongest: ranked.slice(0, 2).map(asSummary),
    weakest: ranked.slice(-2).reverse().map(asSummary),
    separators,
  };
}

function separatorTitle(key: DimensionKey): string {
  switch (key) {
    case "skills":
      return "Deeper evidence on the required stack";
    case "experience":
      return "More years in comparable roles";
    case "responsibility":
      return "Closer overlap with the role's actual scope";
    case "seniority":
      return "Operating at the level being hired for";
    case "industry":
      return "More direct industry experience";
    case "education":
      return "Formal credentials the listing names";
    case "evidence":
      return "Stronger measurable impact";
    default:
      return "Stronger overall evidence";
  }
}

export { bandFor, percentileFor };
