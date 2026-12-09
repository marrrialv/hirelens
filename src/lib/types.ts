/**
 * Domain model for HireLens.
 *
 * Everything the product shows a candidate is derived from these structures.
 * The scoring engine reads them; the UI never invents data that is not here.
 */

/**
 * What the parser stores when a listing never names its employer.
 *
 * A sentinel, not a name — and the distinction matters, because it was being
 * rendered in the slot where real company names go. "Unknown company" set in the
 * same weight as "Spotify" reads as a company called Unknown, or as a bug. It is
 * neither: it is an accurate statement that the pasted text did not contain an
 * employer, and the analysis says so in its warnings.
 *
 * Compare against this rather than the literal, and let the UI decide how to
 * present an absence.
 */
export const UNKNOWN_COMPANY = "Unknown company";

export function hasNamedCompany(company: string | null | undefined): boolean {
  return Boolean(company) && company !== UNKNOWN_COMPANY;
}

/**
 * How to head anything about one job. The employer leads when the listing
 * named one; otherwise the role leads and the line beneath says, plainly,
 * that no employer was named — "Unknown company" as a title read like the
 * product had lost the name, when the listing never had it.
 */
export function jobHeading(company: string | null | undefined, role: string): {
  title: string;
  subtitle: string;
  named: boolean;
} {
  const named = hasNamedCompany(company);
  return named
    ? { title: company as string, subtitle: role, named }
    : { title: role, subtitle: "Employer not named in the listing", named };
}

/** The employer inside a sentence: its name, or a phrase that admits there is none. */
export function employerName(company: string | null | undefined, fallback = "this employer"): string {
  return hasNamedCompany(company) ? (company as string) : fallback;
}

export type SkillCategory =
  | "language"
  | "framework"
  | "cloud"
  | "data"
  | "infrastructure"
  | "practice"
  | "domain"
  | "tooling";

export type Seniority =
  | "intern"
  | "junior"
  | "mid"
  | "senior"
  | "staff"
  | "principal"
  | "manager"
  | "director";

export const SENIORITY_RANK: Record<Seniority, number> = {
  intern: 0,
  junior: 1,
  mid: 2,
  senior: 3,
  staff: 4,
  principal: 5,
  manager: 4,
  director: 6,
};

/* ------------------------------------------------------------------ CV --- */

export interface CvSkill {
  /** As written in the CV. */
  label: string;
  /** Normalised taxonomy key, used for matching. */
  canonical: string;
  category: SkillCategory;
  /** Years the skill appears alongside, when the CV makes that explicit. */
  years: number | null;
  /** Verbatim lines that mention the skill — the evidence trail. */
  evidence: string[];
}

export interface CvRole {
  company: string;
  title: string;
  /**
   * The header line as written in the CV — "Senior Backend Engineer, Northwind
   * Systems — Jan 2019 to Present" — so that evidence found in a role's title
   * can be quoted verbatim rather than reassembled from the parsed parts.
   * Optional because analyses stored before it existed have no such line.
   */
  heading?: string;
  start: string | null;
  end: string | null;
  current: boolean;
  months: number;
  bullets: string[];
  seniority: Seniority | null;
  industry: string | null;
}

export interface CvEducation {
  institution: string;
  credential: string;
  /** The line as written in the CV, so a credential can be quoted verbatim. */
  line?: string;
  field: string | null;
  year: string | null;
}

export interface CvProject {
  name: string;
  description: string;
}

export interface EvidenceQuality {
  bulletCount: number;
  /** Bullets containing a number, %, or scale unit. */
  quantifiedCount: number;
  quantifiedRatio: number;
  /** Bullets that open with a strong action verb. */
  actionVerbRatio: number;
  leadershipSignals: string[];
  scaleSignals: string[];
}

export interface ParsedCv {
  raw: string;
  fileName: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  headline: string | null;
  skills: CvSkill[];
  /**
   * The skills section as written, one line each. `skills` holds only what
   * the taxonomy recognises, which is mostly technology; a marketer's "SEO,
   * HubSpot, Content strategy" was dropped entirely, so the matcher could not
   * see it and reported listed skills as "not in your CV". Kept raw so a
   * listed skill can be told apart from an absent one. Optional: CVs parsed
   * before it existed are re-parsed on the next schema rebuild.
   */
  skillLines?: string[];
  roles: CvRole[];
  education: CvEducation[];
  certifications: string[];
  projects: CvProject[];
  industries: string[];
  totalMonths: number;
  totalYears: number;
  seniority: Seniority | null;
  evidence: EvidenceQuality;
  /** Human-readable description of any unexplained break between dated roles. */
  gaps: string[];
  /** Anything the parser could not confidently determine. */
  warnings: string[];
}

/* ----------------------------------------------------------------- Job --- */

export type RequirementImportance = "required" | "preferred";

export interface JobRequirement {
  label: string;
  canonical: string;
  category: SkillCategory;
  importance: RequirementImportance;
  /**
   * Whether the taxonomy recognised this requirement. Known requirements match
   * through aliases and adjacency; unknown ones — anything outside the software
   * vocabulary the taxonomy happens to cover — match on the listing's own words.
   */
  known: boolean;
  /**
   * Every canonical that satisfies this requirement, when the listing offered a
   * choice — "Go or Rust", "Tableau or Power BI", "AWS, GCP or Azure".
   *
   * Absent for ordinary requirements. Present ones are met by any single
   * member: scoring against only the first turned an option into an obligation
   * and marked candidates missing a skill they were never asked to have.
   */
  alternativeCanonicals?: string[];
  /**
   * `soft` marks a disposition ("highly motivated"). It is shown, because the
   * listing really does ask for it, but never scored: a CV cannot evidence it,
   * and guessing would be exactly the invented judgement this product refuses.
   */
  kind: "hard" | "soft";
  /**
   * What the listing said *about* this requirement after naming it — "AWS
   * experience: EKS, IAM, VPC networking" carries three facets of AWS. Shown
   * beside the requirement, never scored as requirements of their own.
   */
  facets?: string[];
  /** Stemmed content tokens, used to match requirements the taxonomy doesn't know. */
  tokens: string[];
  /**
   * One token set per acceptable alternative when the listing offered a choice
   * ("Tableau or PowerBI"); satisfying any one satisfies the requirement.
   */
  tokenGroups: string[][];
  evidence: string;
}

export interface ParsedJob {
  raw: string;
  sourceUrl: string | null;
  title: string;
  company: string;
  location: string | null;
  workMode: "onsite" | "hybrid" | "remote" | null;
  seniority: Seniority | null;
  minYears: number | null;
  maxYears: number | null;
  requirements: JobRequirement[];
  responsibilities: string[];
  education: string | null;
  industry: string | null;
  /** The listing line the industry was read from, so the claim is checkable. */
  industryEvidence: string | null;
  compensation: string | null;
  warnings: string[];
}

/* ------------------------------------------------------------ Analysis --- */

export type ScoreBand =
  | "exceptional"
  | "strong"
  | "competitive"
  | "stretch"
  | "significant-gaps";

/**
 * The five states a requirement can be in, in the words a reader uses.
 *
 * Lives here rather than beside the table because the landing page marks up
 * a real CV with the same verdicts: two copies would drift, and the whole
 * promise is that the page shows what the product actually says.
 */
export const MATCH_LABEL: Record<MatchStrength, string> = {
  strong: "Proven in a job",
  partial: "Mentioned once",
  "needs-evidence": "Listed, not shown",
  weak: "Something similar",
  missing: "Not in your CV",
};

export const BAND_LABEL: Record<ScoreBand, string> = {
  exceptional: "Very strong match",
  strong: "Strong match",
  competitive: "Good match",
  stretch: "Probably too big a jump",
  "significant-gaps": "Not a good match yet",
};

/**
 * The band, in plain language.
 *
 * `BAND_LABEL` gives a two-word verdict ("Significant gaps"); this is the
 * sentence a person would actually say. Written from the band alone so it can
 * never contradict the score beside it, and phrased as a statement about the
 * *document* rather than about the candidate — this product reads a CV against
 * a listing, and has no basis for a claim about anyone's ability.
 *
 * It lived inside `analysis/verdict.tsx` while the dashboard needed the same
 * sentence for the same score. Two copies of the wording that explains a number
 * is exactly how two screens start describing one analysis differently, so it
 * sits beside the label it elaborates.
 */
export const BAND_SENTENCE: Record<ScoreBand, string> = {
  exceptional:
    "Your CV shows nearly everything this job asks for.",
  strong:
    "Your CV shows most of what this job asks for, with a few gaps worth closing.",
  competitive:
    "Your CV shows a good share of what this job asks for — and several things it does not.",
  stretch:
    "Your CV shows only part of what this job asks for.",
  "significant-gaps":
    "Your CV does not show most of what this job asks for.",
};

export type DimensionKey =
  | "skills"
  | "experience"
  | "responsibility"
  | "seniority"
  | "industry"
  | "education"
  | "evidence";

export interface DimensionScore {
  key: DimensionKey;
  label: string;
  weight: number;
  /** 0–100 before weighting. */
  score: number;
  /** Plain-language explanation of how this number was reached. */
  rationale: string;
  detail: string[];
  /**
   * Whether this dimension was actually assessed, or scored neutrally because
   * the inputs were not there.
   *
   * ## Why the distinction has to be visible
   *
   * A neutral score is not a measurement, and presenting it as one produced a
   * genuinely perverse result: seniority scored **65** when a candidate's level
   * could not be determined and **36** when it was determined to be junior. The
   * same person scored eight points higher on the whole application by having a
   * CV the parser could not read. Neutral is the right *number* — the product
   * does not punish people for what it failed to parse — but it must not be
   * displayed as though it were observed.
   *
   * `assessed: false` lets the interface say "not assessed" instead of printing
   * a confident figure, which is the difference between an honest gap and a
   * fabricated measurement.
   */
  assessed: boolean;
}

export type MatchStrength =
  | "strong"
  | "partial"
  | "weak"
  | "needs-evidence"
  | "missing";


/**
 * Where a claim came from.
 *
 * Every assertion this product makes has to be traceable to something the
 * candidate or the employer actually wrote. An `EvidenceRef` is that trace: the
 * verbatim text, and enough location to find it again. If a statement cannot
 * carry one of these, it is generic advice and does not belong in the output.
 */
export type EvidenceSource =
  | "cv"
  | "listing"
  | "company"
  | "history"
  | "simulation";

export interface EvidenceRef {
  source: EvidenceSource;
  /** Verbatim. Never paraphrased — the user must recognise their own words. */
  quote: string;
  /** Where to find it: "Backend Engineer, Acme · bullet 3", "Requirements". */
  locator: string;
}

/** One line of the arithmetic behind a requirement's score. */
export interface ScoreContribution {
  label: string;
  verdict: "positive" | "partial" | "absent";
}

export interface SkillMatchRow {
  skill: string;
  canonical: string;
  importance: RequirementImportance;
  /** The listing's own elaboration of this requirement, if any. */
  facets?: string[];
  match: MatchStrength;
  /** One-line summary of the evidence, for the collapsed table row. */
  evidence: string;

  /* --- The full trail, shown when the row is expanded --- */

  /** The exact listing line that created this requirement. */
  requirement: EvidenceRef;
  /** Verbatim CV lines demonstrating it. Empty means no evidence found. */
  candidateEvidence: EvidenceRef[];
  /** Adjacent experience that partially counts, with the skill that supplied it. */
  relatedEvidence: EvidenceRef[];
  /** Plain verdict: "Partial match", "No evidence found in your CV". */
  assessment: string;
  /**
   * Whose work the CV line describes, when it is not plainly the
   * candidate's own finished work: they helped, their team did it, they saw
   * or studied it, it is not finished, it has expired, or someone else did
   * it. Absent on rows read before schema 29.
   */
  involvement?: "contributed" | "team" | "exposure" | "in-progress" | "lapsed" | "others";
  /** What is specifically absent, when something is. */
  gap: string | null;
  /** 0–10 now, and after the recommended action — only if it is truthful. */
  strengthNow: number;
  strengthPotential: number;
  /**
   * Modelled points on the overall score this row could still add **by
   * rewriting what is already true**.
   *
   * Zero for a missing requirement, and that is correct: there is no honest
   * wording change that creates experience you have not had.
   */
  pointsAvailable: number;
  /**
   * Modelled points this row is **costing right now**, against a version of
   * the same CV that evidenced it fully.
   *
   * ## Why both numbers exist
   *
   * `pointsAvailable` answers "what can I gain?" and is the right number for a
   * plan. It is the wrong number for "how significant is this?" — and it was
   * the only one the product had, so every genuinely missing requirement was
   * reported as **worth 0 points**. On a corpus of 546 requirement rows, 431 of
   * them told the reader a gap cost nothing.
   *
   * Separating the two lets the analysis say the honest thing about a
   * requirement you do not meet: *this is costing you 9 points, and no rewrite
   * recovers them.* One number without the other is either discouraging or
   * misleading, depending on which one you keep.
   */
  pointsLost: number;
  /**
   * Rough minutes to act on this row, when there is something to do.
   *
   * Carried per row rather than only on a bound recommendation, because not
   * every row produces one — and a reader deciding what to do tonight needs the
   * cost of each option, not just of the three that happened to be ranked.
   */
  effortMinutes: number | null;
  contributions: ScoreContribution[];
  /** Concrete action, only present when the row is not already strong. */
  advice: string | null;
}

/**
 * A recommendation.
 *
 * The shape enforces the specificity rule: you cannot construct one without
 * saying where it applies, quoting what caused it, and stating the modelled
 * effect. `current` carries the candidate's existing wording where a line is
 * being rewritten, so the UI can show before and after rather than describing
 * the change abstractly.
 */
export interface Improvement {
  rank: number;
  title: string;
  /**
   * The `canonical` of the requirement this recommendation is about, when it is
   * about one. Null for advice that is not tied to a single requirement —
   * quantifying bullets, mirroring responsibilities, domain framing.
   *
   * This exists so the analysis page can join a recommendation to its
   * requirement by identity. It used to recover the pairing by searching the
   * recommendation's own prose for a requirement's name, which reliably picked
   * the wrong one: `why` quotes the listing's whole sentence and lists every
   * affected skill, so the text contains names belonging to other requirements.
   * On a normal backend listing that filed "Move PostgreSQL out of your skills
   * list" under *data modelling* and "Decide how to handle the data modelling
   * gap" under *NATS or comparable streaming platform* — both wrong, and a
   * reader following the plan edits the wrong line of their CV.
   *
   * The builder always knows which row it is describing. Carrying it costs one
   * field and removes the guess entirely.
   */
  requirement: string | null;
  /** WHERE — the exact CV section or requirement affected. */
  where: string;
  /** The candidate's existing wording, when this replaces a specific line. */
  current: EvidenceRef | null;
  /** WHY — the evidence that produced this recommendation. */
  why: string;
  /** HOW — the precise action, naming the thing to change. */
  action: string;
  /** The quotes backing `why`, shown as a source trail. */
  evidence: EvidenceRef[];
  from: number;
  to: number;
  delta: number;
  /** Rough minutes of work, so effort can be weighed against impact. */
  effortMinutes: number;
  dimension: DimensionKey;
}

export interface CohortPoint {
  /** 0–100 overall application strength. */
  x: number;
  /** 0–100 role fit. */
  y: number;
  tier: "stronger" | "comparable" | "weaker";
}

export interface Positioning {
  you: { x: number; y: number };
  cohort: CohortPoint[];
  /** Modelled interview-consideration region, expressed on both axes. */
  threshold: { x: number; y: number };
  percentile: number;
  /** Percentile at which the modelled competitive zone begins. */
  thresholdPercentile: number;
  /** Signed distance to that threshold, in percentile points. */
  percentileGap: number;
  /** Highest- and lowest-scoring dimensions, for "where you're strong/weak". */
  strongest: { key: DimensionKey; label: string; score: number }[];
  weakest: { key: DimensionKey; label: string; score: number }[];
  separators: { title: string; detail: string; dimension: DimensionKey }[];
}

/**
 * `observed` claims are traceable to a public source we can link. `inferred`
 * claims are a reading of the listing or of public positioning. The UI renders
 * the two differently and never presents an inference as a fact.
 */
/**
 * Three tiers, and the difference between them is what the reader is entitled
 * to do with the claim.
 *
 * - `observed` — **FACT.** Countable or quotable. Either it is written in a
 *   listing we parsed, or it is a figure we computed from listings the user has
 *   analysed, with the denominator shown. A reader can check it.
 * - `inferred` — **INFERENCE.** Our reading of that evidence. The evidence is
 *   real; the conclusion drawn from it is ours and could be wrong.
 * - `estimated` — **ESTIMATE.** Modelled, with no direct evidence behind this
 *   particular number. Rare by design, and never used for anything that reads
 *   as a hiring statistic.
 *
 * `estimated` was added when the company section started reporting counts: once
 * some claims became arithmetic over a real corpus, lumping them in with
 * readings of a single listing under one "observed" label understated the first
 * and overstated the second.
 */
export type EvidenceKind = "observed" | "inferred" | "estimated";

export interface CompanyClaim {
  text: string;
  basis: EvidenceKind;
  /** Label of the source this came from, for `observed` claims. */
  source?: string;
}

export interface CompanySource {
  label: string;
  url: string | null;
}

export interface CompanyIntel {
  company: string;
  summary: string;
  /** False when we only have the listing itself to go on. */
  hasDeepResearch: boolean;
  sources: CompanySource[];
  values: CompanyClaim[];
  hiringSignals: CompanyClaim[];
  commonBackgrounds: string[];
  interviewSignals: CompanyClaim[];
  conversationTopics: string[];
  watchOuts: string[];
}

export type QuestionCategory =
  | "technical"
  | "behavioural"
  | "experience"
  | "role-specific"
  | "company";

export const QUESTION_CATEGORY_LABEL: Record<QuestionCategory, string> = {
  technical: "Technical",
  behavioural: "Behavioural",
  experience: "Your experience",
  "role-specific": "Role-specific",
  company: "Company-specific",
};

export interface InterviewQuestion {
  id: string;
  category: QuestionCategory;
  question: string;
  relevance: "high" | "medium" | "low";
  /** Underlying 0–100 relevance, used for ordering. */
  relevanceScore: number;
  why: string;
  /** The strongest thing from their own CV to talk about, if we found one. */
  yourEvidence: string | null;
  followUps: string[];
  /** The specific project or role to build the answer from. */
  prepareWith: string | null;
  /** The weakness this question is most likely to expose, stated plainly. */
  watchOut: string | null;
}

export interface InterviewPrep {
  questions: InterviewQuestion[];
  questionsToAsk: string[];
}

/** A line of the suggested rewrite, and where it came from. */
export interface RewriteLine {
  text: string;
  /**
   * `yours` is the candidate's own sentence, verbatim. `missing` is a labelled
   * blank — a prompt for a fact only they have.
   *
   * The distinction is the whole point. A coach that writes the improved answer
   * *for* you hands you something to memorise that is not true of you; the
   * moment an interviewer asks a second question it falls apart. So the rewrite
   * only ever reorders what was actually said and marks the holes.
   */
  source: "yours" | "missing";
}

export interface PracticeDrill {
  title: string;
  /** What to do, concretely enough to start now. */
  instruction: string;
  minutes: number;
}

export interface AnswerEvaluation {
  overall: number;
  scores: {
    technicalDepth: number;
    specificity: number;
    structure: number;
    impact: number;
    communication: number;
  };
  strengths: string[];
  improvements: string[];
  /** Optional model-written coaching line; null when no key is configured. */
  modelNote: string | null;

  /*
   * Everything below is optional because sessions are stored, and a turn
   * recorded before these existed must still load and render. Absent means
   * "this turn was evaluated by an older version", not "there was nothing to
   * say".
   */

  /** Did the answer address the question that was asked? 0–100. */
  relevance?: number;
  /** Parts of the question the answer never went near, quoted from it. */
  unaddressed?: string[];
  /** CV material this question was built on that never came up. */
  missedOpportunities?: string[];
  /** Their answer reordered, with the gaps marked rather than filled. */
  improvedAnswer?: RewriteLine[];
  /** Drills aimed at this answer's weakest dimension. */
  drills?: PracticeDrill[];
}

export interface AnalysisResult {
  id: string;
  createdAt: string;
  userId: string;
  /**
   * The engine version that produced this record.
   *
   * Travels with the analysis so staleness is answerable from the record
   * itself, which is what lets migration happen when someone opens their own
   * analyses rather than for the whole database at boot. Absent on records
   * written before this field existed; treat that as version 1.
   */
  schemaVersion?: number;
  job: ParsedJob;
  cvSnapshot: {
    name: string | null;
    fileName: string | null;
    totalYears: number;
    topSkills: string[];
  };
  score: number;
  band: ScoreBand;
  headline: string;
  summary: string;
  dimensions: DimensionScore[];
  skillRows: SkillMatchRow[];
  strengths: string[];
  gaps: string[];
  improvements: Improvement[];
  positioning: Positioning;
  company: CompanyIntel;
  interview: InterviewPrep;
  cvSuggestions: CvRewrite[];
  /**
   * The library document this check read. Absent on checks made before the
   * library existed; those are attributed by `cvSnapshot.fileName`.
   */
  cvId?: string;
}

export interface CvRewrite {
  original: string;
  recommended: string;
  why: string;
  /** True when the rewrite needs a figure only the candidate can supply. */
  needsInput: boolean;
  /** What that figure is, e.g. "the request volume this served". */
  inputNeeded: string;
}

/* -------------------------------------------------------- Application --- */

export const STAGES = [
  "saved",
  "preparing",
  "applied",
  "assessment",
  "interview",
  "final",
  "offer",
  "rejected",
] as const;

export type Stage = (typeof STAGES)[number];

export const STAGE_LABEL: Record<Stage, string> = {
  saved: "Saved",
  preparing: "Preparing",
  applied: "Applied",
  assessment: "Assessment",
  interview: "Interview",
  final: "Final interview",
  offer: "Offer",
  rejected: "Rejected",
};

export interface TimelineEntry {
  at: string;
  label: string;
  detail: string | null;
}

export interface Application {
  id: string;
  userId: string;
  analysisId: string | null;
  company: string;
  role: string;
  location: string | null;
  score: number | null;
  stage: Stage;
  appliedAt: string | null;
  updatedAt: string;
  nextAction: string | null;
  notes: string;
  timeline: TimelineEntry[];
  sourceUrl: string | null;
}

/* --------------------------------------------------------------- User --- */

export interface OnboardingProfile {
  targetRole: string;
  yearsExperience: string;
  location: string;
  industries: string[];
  targetCompanies: string[];
}

export interface StoredCv {
  fileName: string;
  uploadedAt: string;
  text: string;
  parsed: ParsedCv;
}

/**
 * One CV in the person's library.
 *
 * `User.cv` is still the CV every new job check reads — the "main" one. The
 * library holds every CV the person keeps: the main one, other general CVs,
 * and versions tailored to one job. Making a different CV main copies its
 * text into `User.cv`; nothing that reads `User.cv` had to change.
 */
export interface CvDocument {
  id: string;
  name: string;
  /** A general CV, or one rewritten for a single job. */
  kind: "master" | "tailored";
  archived: boolean;
  fileName: string;
  createdAt: string;
  updatedAt: string;
  text: string;
  parsed: ParsedCv;
  /** For a tailored version: the job it was written for. */
  tailoredFor: { analysisId: string; company: string; role: string } | null;
  /** For a tailored version or a copy: the CV it was made from. */
  sourceId: string | null;
}

export interface CvLibrary {
  /** The document `User.cv` mirrors. */
  mainId: string | null;
  documents: CvDocument[];
}

/**
 * The three plans. Free is the way in, Plus is a monthly allowance, Pro is
 * everything. What each one unlocks is stated once, in `PLAN_LIMITS`
 * (lib/pricing.ts), and every gate reads it from there.
 */
export type PlanId = "free" | "plus" | "pro";

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string | null;
  provider: "password" | "google";
  createdAt: string;
  onboarded: boolean;
  plan: PlanId;
  profile: OnboardingProfile | null;
  cv: StoredCv | null;
  /**
   * The last LinkedIn export that was imported, if any.
   *
   * Kept beside the CV rather than folded into it, for the same reason the CV
   * keeps its raw text: it records where something came from. It is what lets
   * the profile page say when the import happened, lets a second import diff
   * against the first, and gives the person one thing to delete if they change
   * their mind. The merged *content* lives in `cv`, because that is what every
   * analysis reads.
   */
  linkedin: LinkedInProfile | null;
  /**
   * Every CV the person keeps. Absent on accounts created before the
   * library existed; `cvLibraryOf()` derives it from `cv` until the first
   * write stores it.
   */
  cvLibrary?: CvLibrary | null;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  onboarded: boolean;
  plan: PlanId;
  profile: OnboardingProfile | null;
  cv: { fileName: string; uploadedAt: string; totalYears: number; skills: string[] } | null;
}

/* ------------------------------------------------- Interview simulator --- */

export interface SimulationTurn {
  questionId: string;
  question: string;
  answer: string;
  evaluation: AnswerEvaluation;
  /** Incremented each time the candidate retries the same question. */
  attempt: number;
  at: string;
  /**
   * This turn answered a follow-up to `questionId`, not the question itself.
   *
   * Kept on the parent's id deliberately: a follow-up is part of answering that
   * question, so session completion — "every question has an answer" — must not
   * treat it as a separate one to get through.
   */
  isFollowUp?: boolean;
}

export interface SimulationSession {
  id: string;
  userId: string;
  analysisId: string;
  company: string;
  role: string;
  questionIds: string[];
  turns: SimulationTurn[];
  startedAt: string;
  completedAt: string | null;
}

/* ------------------------------------------------------- Integrations --- */

/**
 * A third-party account the user has connected.
 *
 * Tokens never appear on this type. They live encrypted in storage and are
 * decrypted by `store.ts` only at the moment a worker needs to call the
 * provider — so a `Connection` can be handed to a page, logged, or serialised
 * without leaking a credential. `ConnectionSecrets` is the separate, explicitly
 * named shape that carries them.
 */
export const CONNECTION_PROVIDERS = ["google", "linkedin"] as const;
export type ConnectionProvider = (typeof CONNECTION_PROVIDERS)[number];

export type ConnectionStatus = "active" | "needs_reauth" | "revoked";

export interface Connection {
  id: string;
  userId: string;
  provider: ConnectionProvider;
  /** The provider's own account identifier — OIDC `sub`. Used to spot a re-auth
   *  that silently switched accounts. */
  providerAccountId: string | null;
  scopes: string[];
  status: ConnectionStatus;
  expiresAt: string | null;
  connectedAt: string;
  lastSyncAt: string | null;
  /** Provider-specific incremental sync cursor — Google's `syncToken`. */
  syncCursor: string | null;
  /** Non-secret provider metadata: the account email we connected, and so on. */
  data: Record<string, unknown>;
}

/** The credential half, kept apart from `Connection` so it is never passed by accident. */
export interface ConnectionSecrets {
  accessToken: string | null;
  refreshToken: string | null;
}

/**
 * A browser the user has authorised to send job pages.
 *
 * The bearer token itself is never stored — only its SHA-256 digest, so a
 * database disclosure does not hand over working credentials.
 *
 * A row starts life holding a short-lived exchange code instead of a token
 * digest: consent creates the row, and the extension trades the code for the
 * real token over a POST. That is the authorization-code shape, and it exists
 * so the token never travels in a URL where it could land in history or a log.
 */
export interface DeviceToken {
  id: string;
  userId: string;
  label: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  /** Set until the one-time code is exchanged, then cleared. */
  exchangeExpiresAt: string | null;
}

/* -------------------------------------------------------------- Leads --- */

export const LEAD_ORIGINS = ["extension", "discovery", "url"] as const;
export type LeadOrigin = (typeof LEAD_ORIGINS)[number];

export const LEAD_STATUSES = ["new", "analysed", "dismissed"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

/**
 * A job that has arrived but has not been analysed.
 *
 * The holding place between DISCOVER and ANALYZE. Before this existed a job
 * went straight from the paste box into an analysis, which meant every way of
 * getting a job into HireLens had to end in a model call — fine for one job the
 * user typed in, wrong for twenty a saved search found overnight.
 *
 * Analysis stays an explicit act: it costs a model call and a plan quota, so
 * nothing here is analysed without the user asking for it.
 */
export interface JobLead {
  id: string;
  userId: string;
  origin: LeadOrigin;
  /** `greenhouse`, `lever`, or the hostname the extension captured from. */
  source: string | null;
  /** The provider's identifier for the posting, or a normalised URL. Half of
   *  the uniqueness constraint that stops the same job arriving twice. */
  externalId: string | null;
  url: string | null;
  company: string | null;
  role: string | null;
  location: string | null;
  postedAt: string | null;
  capturedAt: string;
  status: LeadStatus;
  analysisId: string | null;
  /** Fingerprint of the description, so the same posting reached through two
   *  boards collapses into one lead. */
  contentHash: string | null;
  /** The captured description, plus whatever the source knew. */
  data: {
    text: string;
    title?: string;
    salary?: string | null;
    tags?: string[];
  };
}

/* ------------------------------------------------------------- Queue --- */

export const JOB_STATUSES = ["pending", "running", "done", "failed"] as const;
export type QueuedJobStatus = (typeof JOB_STATUSES)[number];

/** A unit of work that outlives the request that asked for it. */
export interface QueuedJob {
  id: string;
  kind: string;
  userId: string | null;
  runAfter: string;
  attempts: number;
  status: QueuedJobStatus;
  lockedAt: string | null;
  lastError: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
}

/* ----------------------------------------------------------- LinkedIn --- */

/**
 * A position as LinkedIn records it.
 *
 * Dates arrive as written — "Jan 2021", or sometimes just "2021" — because
 * LinkedIn does not commit to a format and normalising them here would throw
 * away the distinction between "March" and "sometime in 2021". An empty
 * `finishedOn` means the role is current, which is LinkedIn's own convention.
 */
export interface LinkedInPosition {
  company: string;
  title: string;
  description: string | null;
  location: string | null;
  startedOn: string | null;
  finishedOn: string | null;
}

export interface LinkedInEducation {
  school: string;
  degree: string | null;
  startYear: string | null;
  endYear: string | null;
}

/**
 * What was read out of a member's own LinkedIn data export.
 *
 * The export is a member-initiated download: LinkedIn hands the person a ZIP of
 * their own data and they hand it to us. No API terms attach to it, which
 * matters — LinkedIn's API caps storage of most member profile data at 24
 * hours, so a product that needs a profile to persist cannot be built on the
 * API at any price. See `docs/linkedin-import.md`.
 */
export interface LinkedInProfile {
  importedAt: string;
  fileName: string;
  firstName: string | null;
  lastName: string | null;
  headline: string | null;
  summary: string | null;
  industry: string | null;
  location: string | null;
  positions: LinkedInPosition[];
  skills: string[];
  education: LinkedInEducation[];
  /**
   * Files in the archive that were deliberately not opened.
   *
   * Recorded and shown to the user, because "we ignored your messages and your
   * connections" is a claim they should be able to check rather than take on
   * trust.
   */
  skipped: string[];
  warnings: string[];
}

/**
 * What LinkedIn knows that the CV does not, and the other way round.
 *
 * The point of the import. A role with dates the CV omitted, or a skill claimed
 * on one and not the other, is exactly the kind of gap the analysis engine
 * scores — so surfacing it is worth more than silently merging everything.
 */
export interface ProfileDiff {
  /** Roles on LinkedIn with no counterpart in the CV. The main find. */
  newRoles: LinkedInPosition[];
  /** Roles in the CV that LinkedIn does not list. Shown, never merged away. */
  cvOnlyRoles: { company: string; title: string }[];
  /** Roles present in both, with the months each source implies. */
  matched: {
    company: string;
    title: string;
    cvMonths: number;
    linkedInMonths: number;
  }[];
  newSkills: string[];
  cvOnlySkills: string[];
  cvYears: number;
  linkedInYears: number;
}

/* ---------------------------------------------------------- Discovery --- */

/**
 * The applicant tracking systems whose job boards are public.
 *
 * Only sources whose live response shape has actually been read are listed
 * here. Greenhouse, Lever and Ashby all publish their customers' boards as
 * unauthenticated JSON — that is what the endpoints are *for*, so job boards
 * can list the roles.
 *
 * Workable, Recruitee and Personio are documented as having public endpoints
 * too and are deliberately absent: their shapes could not be confirmed against
 * a live board, and an adapter written against a guessed shape is a parser that
 * fails silently on real data. See `docs/job-discovery.md`.
 */
export const DISCOVERY_SOURCES = ["greenhouse", "lever", "ashby"] as const;
export type DiscoverySource = (typeof DISCOVERY_SOURCES)[number];

export type SearchCadence = "daily" | "weekly" | "paused";

/**
 * A company whose board is watched on a schedule.
 *
 * Company-first rather than keyword-first, because onboarding already asks
 * which employers someone is aiming at — so the first useful version of
 * discovery needs no new input from anyone. A general search box can follow
 * once the adapters and the deduplication are proven against real feeds.
 */
export interface JobSearch {
  id: string;
  userId: string;
  /** The company as the person wrote it. */
  label: string;
  query: {
    kind: "company";
    company: string;
    /** The ATS this company's board was found on, once probing succeeded. */
    source: DiscoverySource | null;
    /** The slug that board answers to. */
    boardToken: string | null;
    /** When resolution last ran — so a failure is retried, not hammered. */
    resolvedAt: string | null;
    /**
     * A posting is only captured if its title contains one of these.
     *
     * Without it a company with four hundred open roles fills the inbox with
     * warehouse and sales vacancies. Seeded from the target role in onboarding.
     */
    titleKeywords: string[];
  };
  cadence: SearchCadence;
  lastRunAt: string | null;
  /** What the last run did, so the UI can be honest about silence. */
  lastResult: {
    at: string;
    found: number;
    added: number;
    error: string | null;
  } | null;
  createdAt: string;
}

/* ----------------------------------------------------------- Calendar --- */

export const MATCH_STATES = ["suggested", "confirmed", "ignored"] as const;
export type MatchState = (typeof MATCH_STATES)[number];

/**
 * An interview found on a connected calendar.
 *
 * ## Only interviews are stored
 *
 * The sync reads the calendar and keeps **only** the events that look like an
 * interview. Everything else — the dentist, the standup, the birthday — is
 * classified in memory and dropped without ever being written.
 *
 * That is the single most important decision in this feature. A product that
 * mirrors somebody's whole calendar into its own database has taken custody of
 * their entire life for the sake of finding four events a month, and no amount
 * of encryption makes that a reasonable trade.
 *
 * Attendees are reduced to **domains** for the same reason. `acme.com` is what
 * matching needs; `alex.rivera@acme.com` is a person's contact details, and
 * storing it would buy nothing.
 */
export interface CalendarEvent {
  id: string;
  userId: string;
  connectionId: string;
  /** Google's event id — the other half of the key that stops duplicates. */
  providerEventId: string;
  startsAt: string;
  endsAt: string | null;
  summary: string | null;
  /** Meet, Zoom or Teams link, so the prep brief can offer the join button. */
  conferencingUrl: string | null;
  /** The application this belongs to, once a person has confirmed it. */
  applicationId: string | null;
  matchState: MatchState;
  /** 0–1. Shown as reasoning, never used to skip the confirmation. */
  matchConfidence: number | null;
  updatedAt: string;
  data: {
    /** Attendee domains only. Never addresses. */
    domains: string[];
    location: string | null;
    /** Why this was thought to be an interview, in the user's language. */
    reasons: string[];
  };
}
