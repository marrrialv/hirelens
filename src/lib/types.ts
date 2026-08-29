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

export const BAND_LABEL: Record<ScoreBand, string> = {
  exceptional: "Exceptional match",
  strong: "Strong candidate",
  competitive: "Competitive",
  stretch: "Possible stretch",
  "significant-gaps": "Significant gaps",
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
    "Your CV evidences nearly everything this role is asking for, in its own terms.",
  strong:
    "Your CV evidences most of what this role is asking for, with a few gaps worth closing.",
  competitive:
    "Your CV evidences a solid share of what this role is asking for, and several things it does not.",
  stretch:
    "Your CV currently demonstrates only part of what this role is asking for.",
  "significant-gaps":
    "Your CV leaves most of what this role is asking for unevidenced.",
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

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string | null;
  provider: "password" | "google";
  createdAt: string;
  onboarded: boolean;
  plan: "free" | "pro";
  profile: OnboardingProfile | null;
  cv: StoredCv | null;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  onboarded: boolean;
  plan: "free" | "pro";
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
