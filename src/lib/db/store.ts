import "server-only";
import { randomBytes } from "node:crypto";
import type {
  AnalysisResult,
  Application,
  CalendarEvent,
  Connection,
  ConnectionProvider,
  ConnectionSecrets,
  DeviceToken,
  JobLead,
  JobSearch,
  LeadOrigin,
  LeadStatus,
  QueuedJob,
  QueuedJobStatus,
  SearchCadence,
  SimulationSession,
  Stage,
  User,
} from "@/lib/types";
import type {
  ConnectionRecord,
  DeviceTokenRecord,
  StorageBackend,
} from "./backend";
import { postgresBackend } from "./pg-backend";
import { databaseUrl } from "./url";
import { jsonBackend, markJsonDocumentMigrated } from "./json-backend";
import {
  contentFingerprint,
  decryptSecret,
  encryptSecret,
  hashToken,
  newOpaqueToken,
} from "@/lib/crypto/secrets";

/**
 * Record ids.
 *
 * A local copy rather than `session.ts`'s `newId`, and not an oversight:
 * `session.ts` imports `findUserById` from this file, so importing back the
 * other way would be a cycle. Nine bytes of base64url, the same shape the rest
 * of the product uses.
 */
function newId(prefix: string): string {
  return `${prefix}_${randomBytes(9).toString("base64url")}`;
}

/**
 * Persistence.
 *
 * One repository interface, two implementations. `DATABASE_URL` selects
 * Postgres; without it, development falls back to a JSON file on disk.
 *
 * ## Why the fallback is development-only
 *
 * The JSON file *was* the whole database. On a serverless host its filesystem
 * is ephemeral and per-instance, so a deploy wiped every account and CV, and
 * two instances served divergent copies. Production now refuses to start
 * without `DATABASE_URL` rather than silently falling back — a silent fallback
 * here loses data, and losing data quietly is the worst failure this file can
 * have.
 *
 * ## What lives where
 *
 * Backends own the reads and writes that touch storage, and nothing else.
 * Everything derived — the monthly count, recurring gaps, search statistics,
 * the application timeline — lives here as ordinary functions over those
 * primitives. Those are the interesting calculations in this product, and
 * keeping one copy is what stops the two backends disagreeing about a user's
 * own statistics.
 */

/**
 * Increment when `AnalysisResult` gains or changes a field the UI reads, **or**
 * when the parser or scoring engine changes in a way that would give a stored
 * analysis a different answer. A score is only trustworthy if it reflects the
 * engine that is running now.
 *
 * 4: wider quantity detection, level detection for non-software titles, and
 *    subject-overlap responsibility matching.
 * 7: requirements are extracted from the listing's own wording rather than
 *    looked up in a fixed skill list, so every stored analysis of a
 *    non-software role was scored against requirements that were never read.
 * 8: equal-opportunity statements, HR policy prose and scope disclaimers are no
 *    longer read as requirements. Stored analyses held dozens of them —
 *    `age`, `ancestry`, `creed`, `disability`, `compensation`, `termination` —
 *    each scored as a gap.
 * 9: application rows are refreshed from their rebuilt analysis. Seven versions
 *    of parser and scoring fixes had never reached the applications list; on
 *    the development dataset 13 of 19 rows disagreed with their own analysis,
 *    three by roughly 50 points.
 * 10: compensation and benefits lines are no longer mined for requirements, and
 *    a preposition left at the front of a split item is stripped. Also
 *    regenerates interview questions, which had been templating credentials
 *    into "how have you worked with a Bachelor's degree".
 * 11: credentials get credential advice rather than "if you have used Master's
 *    Degree in Finance — a migration, an on-call rotation — add it".
 * 12: credentials are matched against the education section instead of role
 *    wording. Asserting a qualification someone does not have is the worst
 *    error this product can make.
 * 13: recommendations carry the requirement they are about. The analysis page
 *    used to recover that pairing by searching the recommendation's own prose
 *    and taking the longest match, which filed 34% of them under a requirement
 *    the advice had nothing to do with.
 * 14: company extraction, requirement parsing and evidence matching were all
 *    rebuilt, and every stored analysis holds the old answers. Specifically:
 *    employers written as "Company — Location" parsed as "Unknown company";
 *    "What we offer" and its contents were scored as failed requirements;
 *    sections under headings like "Essential requirements" were dropped whole;
 *    a CV with no EXPERIENCE heading parsed to zero roles and scored every
 *    requirement as missing; qualifier words like "professional" were required
 *    to appear in the CV, which downgraded genuine matches to "adjacent"; and
 *    "Go or Rust" was scored as two obligations rather than one choice.
 * 15: technical requirements were being deleted as personality traits. The
 *    soft-trait pattern matches the prefix `drive`, so "event-driven
 *    architecture" was classified as a disposition — and dispositions are
 *    excluded from scoring, so it was parsed, counted, and then vanished before
 *    it reached a row. The same applied to test-driven development,
 *    domain-driven design, and data-driven anything.
 * 16: requirement rows carry what they cost, not only what is recoverable.
 *    `pointsAvailable` is 0 for a requirement the candidate does not meet —
 *    correctly, since no rewrite creates experience — and it was the only
 *    figure a row carried. Across a 546-row corpus, 431 rows told the reader
 *    their most obvious gaps were worth 0 points. Rows now also carry
 *    `pointsLost` and a per-row `effortMinutes`, and stored analyses hold
 *    neither.
 * 17: the plan no longer claims points the rows say are unrecoverable. A
 *    recommendation titled after one requirement now claims only what that
 *    requirement can recover, so "Decide how to handle the data modelling gap
 *    — +8 points" can no longer sit a scroll away from a row reporting that
 *    data modelling is missing and 0 points are recoverable.
 * 18: three scoring corrections, each of which changes stored numbers.
 *    "Relevant experience" counted years without checking relevance, so a
 *    marketing manager scored 94 against a backend developer's 87 on a backend
 *    listing — and won the whole application. Responsibility overlap matched
 *    verbs as bare substrings, so "Own service reliability" matched "owned and
 *    earned channels" while "build" failed to match "Built", scoring the same
 *    pair 30 to 0 in exactly the wrong direction. And dimensions that could not
 *    be assessed carried a fixed neutral figure, so an undeterminable seniority
 *    (65) beat a determinable junior one (36) — a CV scored better for being
 *    unparseable.
 * 19: the evaluation suite (tests/eval-report.ts) found five defects that
 *    change stored rows. Elaborations of a requirement — "AWS: EKS, IAM, VPC
 *    networking" — were each scored as a separate required row, so a senior
 *    who ran AWS for a living was marked as missing three things; they are
 *    facets of one row now. Evidence quotes were assembled from parsed parts
 *    (a role's title and company, an entire role's bullets joined) rather
 *    than quoted from the CV; every quote is now a line the candidate wrote.
 *    Sub-point costs rounded to "0 points". A CV with no dated roles scored
 *    "0 years"; it is now unassessed and says why. Industry was the first
 *    keyword found anywhere in the text, so one "security" bullet classified
 *    a satellite operator; it is ranked by where the words sit, and a degree
 *    no longer makes "education" a candidate's industry.
 * 20: the wording of every stored rationale and detail line. The scoring
 *    engine writes sentences into the record — "your CV evidences 5 of the 9
 *    required requirements this listing states" — so a plain-language pass
 *    over them is invisible to anyone whose analysis already exists. No
 *    number changes; only the words a person reads.
 * 21: the second half of that pass — the verdict words ("Claimed, not
 *    demonstrated" → "Listed, not shown"), the seven dimension labels, and
 *    the advice, which told a solicitor missing a bar admission to add "a
 *    migration, a project, an on-call rotation". The engine does not know
 *    the trade, so it no longer supplies examples from one.
 * 22: the last of the stored sentences — the skills rationale and the
 *    rewrite reasons, which still spoke of evidence and calibration.
 * 23: a plain-English pass over every stored sentence — the advice ran to
 *    44-71 words in one breath. One idea per sentence now; no numbers move.
 * 24: the verdict sentences, which described the situation instead of
 *    saying what to do. No numbers move.
 * 25: CV rewrites stopped upgrading claims. "Helped with X" was rewritten
 *    as "Built and maintained X", which says more than the person did; the
 *    verb is now a question only they can answer. No numbers move.
 * 26: the skills section is read as written. Skills outside the taxonomy —
 *    most non-technical ones, "SEO", "Vendor management" — were dropped,
 *    so a skill the CV lists was reported as not in the CV at all. They now
 *    read as listed, not shown. Scores move for CVs that list such skills.
 *    Rewrite templates stopped assuming every team is engineers, and treat
 *    numbers written as words as numbers.
 * 27: the matcher, measured against a labelled benchmark (tests/fixtures/
 *    benchmark.ts). Paraphrases of non-technical work are read through
 *    concepts ("led a team of 8" shows managing a team); certificates are
 *    found wherever the CV lists them, with levels compared; a requirement's
 *    own "N+ years" is checked against the roles that show it; words that
 *    share six letters and no meaning (internal/international) no longer
 *    match; and a two-word requirement must sit together on one line.
 *    Scores move in both directions.
 * 28: a tool and the kind of work it does are no longer the same skill.
 *    "Data pipelines" and "ETL" were aliases of Airflow, "data warehouse"
 *    and BigQuery of Snowflake, Kinesis of Kafka — so a listing asking for
 *    data pipelines read as asking for Airflow, and ETL work was credited as
 *    Airflow. Generic terms are their own rows now; a tool still proves the
 *    work it does (Airflow shows data pipelines); rival products are similar,
 *    not the same. Scores move where listings or CVs named these.
 * 29: whose work a line describes, and whether it is finished. A line that
 *    gives the work to someone else ("…the platform team, who migrated…"),
 *    only saw it ("shadowed", "a course in"), or names a qualification not
 *    finished or expired ("working towards", "expected 2027", "expired")
 *    is no longer proof. Help and team work ("helped", "part of the team
 *    that") is shown at most once. And a short skills line ("Go,
 *    PostgreSQL, Docker") is a skills list, not proof from a role. Scores
 *    move down where CVs said these.
 */
export const SCHEMA_VERSION = 29;

/* ----------------------------------------------------- Backend selection --- */

let selected: StorageBackend | null = null;

function backend(): StorageBackend {
  if (selected) return selected;

  if (databaseUrl()) {
    selected = postgresBackend;
    return selected;
  }

  if (process.env.NODE_ENV === "production") {
    /*
     * One escape hatch, and it is named so it cannot be set by accident.
     *
     * `next start` always runs as production, so without this there is no way
     * to smoke-test a production build locally before deploying it — the first
     * signed-in page throws. That is a real gap: the build is the thing that
     * ships, and "it worked in dev" is not a check.
     *
     * The guard it relaxes exists to prevent silent data loss, so this is not
     * silent: it warns on every process that uses it, and the health endpoint
     * reports the file backend, which is the signal an uptime check would catch
     * immediately. Never set it on a real deployment.
     */
    if (process.env.HIRELENS_UNSAFE_FILE_STORE === "1") {
      console.warn(
        "\n[hirelens] HIRELENS_UNSAFE_FILE_STORE=1 — serving a production build " +
          "from the local JSON file.\n" +
          "           Data will be lost on redeploy and will diverge between instances.\n" +
          "           This is for local smoke tests only.\n",
      );
      selected = jsonBackend;
      return selected;
    }

    throw new Error(
      "DATABASE_URL is not set. Production will not fall back to the JSON file " +
        "store: it lives on an ephemeral per-instance filesystem, so every deploy " +
        "would discard all accounts, CVs and analyses.",
    );
  }

  selected = jsonBackend;
  return selected;
}

/** Which store is serving this process — used by the health check. */
export function backendName(): string {
  return backend().name;
}

/* --------------------------------------------------------------- Users --- */

export async function findUserByEmail(email: string): Promise<User | null> {
  return backend().findUserByEmail(email);
}

export async function findUserById(id: string): Promise<User | null> {
  return backend().findUserById(id);
}

export async function insertUser(user: User): Promise<User> {
  return backend().insertUser(user);
}

export async function updateUser(
  id: string,
  patch: Partial<Omit<User, "id">>,
): Promise<User | null> {
  return backend().updateUser(id, patch);
}

/* ------------------------------------------------------------ Analyses --- */

export async function insertAnalysis(analysis: AnalysisResult): Promise<AnalysisResult> {
  const stamped = { ...analysis, schemaVersion: SCHEMA_VERSION };
  return backend().insertAnalysis(stamped, SCHEMA_VERSION);
}

/**
 * Bring one analysis up to the current engine.
 *
 * Every analysis keeps the raw listing text it was built from and every user
 * keeps their parsed CV, so the honest response to a schema change is to re-run
 * the pipeline rather than patch fields in or discard the record. A rebuild
 * that throws leaves the stored record untouched and unstamped, so it is
 * retried once the bug is fixed rather than being lost.
 */
async function rebuild(analysis: AnalysisResult): Promise<AnalysisResult> {
  const user = await backend().findUserById(analysis.userId);
  if (!user?.cv) return analysis;

  const { runAnalysis } = await import("@/lib/analysis/run");
  const { parseCv } = await import("@/lib/parsing/cv-parser");
  const { cvLibraryOf } = await import("@/lib/cv-library");

  /* Rebuild against the CV the check read — not whichever CV is main now. */
  const source =
    (analysis.cvId && cvLibraryOf(user).documents.find((doc) => doc.id === analysis.cvId)) || null;
  const cvText = source?.text ?? user.cv.text;
  const cvFile = source?.fileName ?? user.cv.fileName;

  /*
   * Re-parse the CV first.
   *
   * `user.cv.parsed` is frozen at upload time, so a parser improvement never
   * reaches anyone who already uploaded — their quantified ratio, skills and
   * role bullets stay at whatever the parser produced that day. The raw text is
   * kept precisely so this is possible.
   */
  let parsed = source?.parsed ?? user.cv.parsed;
  try {
    parsed = parseCv(cvText, cvFile);
  } catch (error) {
    console.warn(`[hirelens] could not re-parse CV for ${user.id}:`, error);
  }

  const rebuilt: AnalysisResult = {
    ...(await runAnalysis({
      id: analysis.id,
      userId: analysis.userId,
      cv: parsed,
      jobText: analysis.job.raw,
      sourceUrl: analysis.job.sourceUrl,
      // Migration must not depend on a network call or an API key.
      useModel: false,
    })),
    createdAt: analysis.createdAt,
    schemaVersion: SCHEMA_VERSION,
    ...(analysis.cvId ? { cvId: analysis.cvId } : {}),
  };

  await backend().replaceAnalysis(rebuilt, SCHEMA_VERSION);
  await refreshApplicationsFor(analysis.userId, rebuilt);
  return rebuilt;
}

const isStale = (analysis: AnalysisResult) =>
  (analysis.schemaVersion ?? 1) < SCHEMA_VERSION;

/**
 * Rebuild if needed, on read.
 *
 * This replaced a whole-database migration that ran inside the first store read
 * after a version bump — every analysis belonging to every user, synchronously,
 * while one person waited for one page. Scoping it to the records actually
 * being opened means the cost lands on the user whose data it is, and in
 * proportion to what they asked for.
 */
async function current(analysis: AnalysisResult): Promise<AnalysisResult> {
  if (!isStale(analysis)) return analysis;
  try {
    return await rebuild(analysis);
  } catch (error) {
    // A failed rebuild is a bug in the pipeline, not a reason to withhold the
    // user's record. Serve what we have.
    console.warn(`[hirelens] could not migrate analysis ${analysis.id}:`, error);
    return analysis;
  }
}

export async function findAnalysis(
  id: string,
  userId: string,
): Promise<AnalysisResult | null> {
  const analysis = await backend().findAnalysis(id, userId);
  return analysis ? current(analysis) : null;
}

export async function listAnalyses(userId: string): Promise<AnalysisResult[]> {
  const analyses = await backend().listAnalyses(userId);
  if (!analyses.some(isStale)) return analyses;

  // Sequential rather than parallel: a rebuild is CPU-bound, and firing twenty
  // at once on a serverless instance is how a page times out instead of being
  // merely slow.
  const fresh: AnalysisResult[] = [];
  for (const analysis of analyses) fresh.push(await current(analysis));

  if (backend().name === "json-file" && (await backend().allAnalysesCurrent(SCHEMA_VERSION))) {
    await markJsonDocumentMigrated(SCHEMA_VERSION);
  }
  return fresh;
}

/** Analyses this month, used to enforce the free-plan limit. */
export async function countAnalysesThisMonth(userId: string): Promise<number> {
  const analyses = await backend().listAnalyses(userId);
  const since = new Date();
  since.setDate(1);
  since.setHours(0, 0, 0, 0);
  return analyses.filter((analysis) => new Date(analysis.createdAt) >= since).length;
}

/* -------------------------------------------------------- Applications --- */

/**
 * Applications carry a *copy* of their analysis, and it has to be refreshed.
 *
 * `company`, `role`, `location` and `score` are denormalised onto the row at
 * creation time so the list can render without loading twenty analyses. That is
 * a reasonable trade — but nothing updated those copies when the analyses
 * beneath them were rebuilt, so every parser and scoring improvement reached
 * the analysis page and stopped there. On a real dataset 13 of 19 applications
 * disagreed with their own analysis, three by around 50 points, with both
 * numbers rendered as "application strength" a few hundred pixels apart.
 *
 * Only derived fields are touched. `stage`, `nextAction`, `notes`, `appliedAt`
 * and `timeline` are the user's own; `nextAction` in particular is seeded from
 * the analysis but editable afterwards, so overwriting it would silently
 * discard what someone typed.
 */
async function refreshApplicationsFor(
  userId: string,
  analysis: AnalysisResult,
): Promise<void> {
  const applications = await backend().listApplications(userId);
  for (const application of applications) {
    if (application.analysisId !== analysis.id) continue;
    if (
      application.company === analysis.job.company &&
      application.role === analysis.job.title &&
      application.location === analysis.job.location &&
      application.score === analysis.score
    ) {
      continue;
    }
    await backend().replaceApplication({
      ...application,
      company: analysis.job.company,
      role: analysis.job.title,
      location: analysis.job.location,
      score: analysis.score,
    });
  }
}

export async function listApplications(userId: string): Promise<Application[]> {
  return backend().listApplications(userId);
}

export async function findApplication(
  id: string,
  userId: string,
): Promise<Application | null> {
  return backend().findApplication(id, userId);
}

export async function insertApplication(application: Application): Promise<Application> {
  return backend().insertApplication(application);
}

export async function updateApplication(
  id: string,
  userId: string,
  patch: Partial<Pick<Application, "stage" | "notes" | "nextAction" | "appliedAt">>,
): Promise<Application | null> {
  const application = await backend().findApplication(id, userId);
  if (!application) return null;

  const now = new Date().toISOString();
  const timeline = [...application.timeline];

  if (patch.stage && patch.stage !== application.stage) {
    timeline.push({ at: now, label: `Moved to ${patch.stage}`, detail: null });
  }

  const appliedAt =
    patch.stage === "applied" && !application.appliedAt
      ? now
      : (patch.appliedAt ?? application.appliedAt);

  return backend().replaceApplication({
    ...application,
    ...patch,
    appliedAt,
    timeline,
    updatedAt: now,
  });
}

export async function deleteApplication(id: string, userId: string): Promise<boolean> {
  return backend().deleteApplication(id, userId);
}

/* --------------------------------------------------------- Simulations --- */

export async function upsertSimulation(
  session: SimulationSession,
): Promise<SimulationSession> {
  return backend().upsertSimulation(session);
}

export async function findSimulation(
  id: string,
  userId: string,
): Promise<SimulationSession | null> {
  return backend().findSimulation(id, userId);
}

export async function listSimulations(userId: string): Promise<SimulationSession[]> {
  return backend().listSimulations(userId);
}

/* --------------------------------------------------------- Account ops --- */

/** Hard delete, used by Settings → Delete account. */
export async function deleteAccount(userId: string): Promise<void> {
  await backend().deleteAccount(userId);
}

/* ---------------------------------------------------------- Analytics --- */

export interface SearchStats {
  applications: number;
  /**
   * Applications that actually carry a score.
   *
   * Exposed because the dashboard's empty state has to state the real
   * threshold. It said "patterns need at least six scored applications. You
   * have 3" while counting *all* applications and gating on two separate
   * numbers — so a user with six unscored applications was told they had
   * enough, and one with five scored was told the wrong thing about why.
   */
  scored: number;
  interviews: number;
  offers: number;
  averageScore: number | null;
  /** Null until there is enough history to say anything honest. */
  insights: string[];
  hasEnoughData: boolean;
  /**
   * Every scored application in the order it was created, for the trend line.
   *
   * Ordered by *when the application was made*, not by score — the chart is
   * answering "are my applications getting stronger", and sorting by value
   * would draw a rising line out of any set of numbers whatsoever.
   *
   * The x-axis is application sequence rather than calendar time. Someone who
   * applies to four roles in one evening and two more a month later should see
   * six evenly spaced points; spacing them by date would compress the four into
   * a vertical smear and imply the gap was the interesting part.
   */
  trend: { value: number; label: string }[];
  /** Movement from the first half of that series to the second, in points. */
  trendDelta: number | null;
}

const INTERVIEW_STAGES: Stage[] = ["interview", "final", "offer"];

/** One skill, and how often it has come up short across everything analysed. */
export interface RecurringGap {
  skill: string;
  canonical: string;
  /** Analyses where this was required and the CV did not evidence it. */
  timesShort: number;
  /** Analyses where it was required at all — the denominator. */
  timesRequired: number;
  /** True whenever every shortfall is "claimed but never shown". */
  fixableByWriting: boolean;
  /** Companies whose listings asked for it and didn't find it. */
  companies: string[];
  /** Sum of modelled points it is costing across those analyses. */
  pointsCost: number;
}

/**
 * The gaps that follow you from job to job.
 *
 * A single analysis tells you what one employer wanted. Across a search, the
 * same requirement failing five times is a far more valuable signal: it is the
 * difference between "this listing wanted Kubernetes" and "every role I want
 * requires Kubernetes and my CV never shows it". That second sentence is worth
 * a weekend of someone's time, and no single-analysis view can produce it.
 */
export async function recurringGaps(userId: string): Promise<RecurringGap[]> {
  const analyses = await listAnalyses(userId);
  const byCanonical = new Map<string, RecurringGap>();

  for (const analysis of analyses) {
    for (const row of analysis.skillRows) {
      if (row.importance !== "required") continue;

      const entry = byCanonical.get(row.canonical) ?? {
        skill: row.skill,
        canonical: row.canonical,
        timesShort: 0,
        timesRequired: 0,
        fixableByWriting: true,
        companies: [],
        pointsCost: 0,
      };
      entry.timesRequired += 1;

      if (row.match !== "strong") {
        entry.timesShort += 1;
        entry.pointsCost += row.pointsAvailable;
        if (!entry.companies.includes(analysis.job.company)) {
          entry.companies.push(analysis.job.company);
        }
        // A gap is only a writing problem if every instance of it is one. One
        // listing where the skill is genuinely absent makes it a real gap.
        if (row.match === "missing" || row.match === "weak") entry.fixableByWriting = false;
      }

      byCanonical.set(row.canonical, entry);
    }
  }

  return [...byCanonical.values()]
    .filter((gap) => gap.timesShort >= 2)
    .sort((a, b) => b.timesShort - a.timesShort || b.pointsCost - a.pointsCost);
}

export async function searchStats(userId: string): Promise<SearchStats> {
  const applications = await listApplications(userId);
  const scored = applications.filter(
    (application): application is Application & { score: number } =>
      typeof application.score === "number",
  );

  const interviews = applications.filter((application) =>
    INTERVIEW_STAGES.includes(application.stage),
  ).length;
  const offers = applications.filter((application) => application.stage === "offer").length;

  const averageScore = scored.length
    ? Math.round(
        scored.reduce((total, application) => total + application.score, 0) / scored.length,
      )
    : null;

  // Personal analytics are only meaningful with real history behind them. Below
  // the threshold we show the empty state rather than a statistic built on two
  // data points.
  const hasEnoughData = applications.length >= 6 && scored.length >= 4;
  const insights: string[] = [];

  if (hasEnoughData) {
    const high = scored.filter((application) => application.score >= 80);
    const low = scored.filter((application) => application.score < 70);
    const rate = (group: typeof scored) =>
      group.length
        ? group.filter((application) => INTERVIEW_STAGES.includes(application.stage)).length /
          group.length
        : 0;

    const highRate = rate(high);
    const lowRate = rate(low);

    /*
     * The ratio is stated qualitatively, and only with enough behind it.
     *
     * This read "converting to interviews 1.7× more often" — a causal claim
     * about the score's predictive power, printed to one decimal place, from a
     * sample that could be **two applications in each bucket**. One extra
     * interview either way swung it by a factor of two, and a reader has no way
     * to see that from the sentence.
     *
     * The gate is now five per bucket and the number is gone. Ten applications
     * still cannot support a decimal, but they can support "more often than",
     * which is the part that is actually useful — and the counts are shown so
     * the reader can weigh it themselves.
     */
    if (high.length >= 5 && low.length >= 5 && lowRate > 0 && highRate > lowRate * 1.25) {
      const highCount = high.filter((a) => INTERVIEW_STAGES.includes(a.stage)).length;
      const lowCount = low.filter((a) => INTERVIEW_STAGES.includes(a.stage)).length;
      insights.push(
        `Your higher-scoring applications have reached interview more often: ${highCount} of ${high.length} scored above 80, against ${lowCount} of ${low.length} scored below 70. That is your own history, not a general rule.`,
      );
    }

    /*
     * A fraction rather than a percentage, until a percentage means something.
     *
     * "17% of your applications reach an interview" from six applications is
     * one interview, and the next application moves it to 29%. Presenting it to
     * the unit implies a stable rate that six data points cannot establish, and
     * the sentence went on to diagnose *where the bottleneck is* on that basis.
     *
     * Below twenty applications the count is shown as it is. Above, a rounded
     * percentage is reasonable and still says whose history it is.
     */
    if (interviews > 0 && applications.length > 0) {
      if (applications.length >= 20) {
        const conversion = Math.round((interviews / applications.length) * 100);
        insights.push(
          `${conversion}% of your applications have reached an interview (${interviews} of ${applications.length}).`,
        );
      } else {
        insights.push(
          `${interviews} of your ${applications.length} applications have reached an interview so far — too few to read a rate from, but the two figures are worth watching as the number grows.`,
        );
      }
    }
  }

  /*
   * The trend series.
   *
   * Needs at least three points: two draw a straight line between whatever the
   * candidate happened to score twice, which reads as a trend and is not one.
   * `trendDelta` compares the mean of the first half against the mean of the
   * second, which is noisy but honest — and only appears at five or more, where
   * each half has at least two applications behind it.
   */
  const chronological = [...scored].sort(
    (a, b) =>
      new Date(a.appliedAt ?? a.updatedAt).getTime() -
      new Date(b.appliedAt ?? b.updatedAt).getTime(),
  );
  const trend = chronological.map((application) => ({
    value: application.score,
    label: application.company,
  }));

  let trendDelta: number | null = null;
  if (trend.length >= 5) {
    const half = Math.floor(trend.length / 2);
    const mean = (xs: typeof trend) =>
      xs.reduce((total, point) => total + point.value, 0) / xs.length;
    trendDelta = Math.round(mean(trend.slice(-half)) - mean(trend.slice(0, half)));
  }

  return {
    applications: applications.length,
    scored: scored.length,
    interviews,
    offers,
    averageScore,
    insights,
    hasEnoughData,
    trend: trend.length >= 3 ? trend : [],
    trendDelta,
  };
}

/* --------------------------------------------------------- Integrations --- */

/**
 * Connections, with the credential handling in one place.
 *
 * Encryption sits here rather than in either backend so there is exactly one
 * implementation of it, for the same reason `recurringGaps` and `searchStats`
 * live here: two copies of something this consequential are two chances to
 * disagree.
 */

export interface ConnectionInput {
  userId: string;
  provider: ConnectionProvider;
  providerAccountId: string | null;
  scopes: string[];
  accessToken: string | null;
  /** Omit on a re-consent that did not return one — the stored value is kept. */
  refreshToken?: string | null;
  expiresAt: string | null;
  syncCursor?: string | null;
  data?: Record<string, unknown>;
}

/** Strip the ciphertext columns before a connection can reach a page. */
function publicConnection(record: ConnectionRecord): Connection {
  const { accessTokenEnc, refreshTokenEnc, ...rest } = record;
  void accessTokenEnc;
  void refreshTokenEnc;
  return rest;
}

export async function saveConnection(input: ConnectionInput): Promise<Connection> {
  const existing = await backend().findConnection(input.userId, input.provider);

  const record: ConnectionRecord = {
    id: existing?.id ?? newId("con"),
    userId: input.userId,
    provider: input.provider,
    providerAccountId: input.providerAccountId,
    scopes: input.scopes,
    accessTokenEnc: input.accessToken ? encryptSecret(input.accessToken) : null,
    refreshTokenEnc:
      input.refreshToken === undefined
        ? (existing?.refreshTokenEnc ?? null)
        : input.refreshToken
          ? encryptSecret(input.refreshToken)
          : null,
    expiresAt: input.expiresAt,
    status: "active",
    /*
     * A cursor is only meaningful for the account that produced it. Reconnecting
     * a *different* provider account has to start from scratch, or the first
     * incremental sync would silently return another calendar's changes.
     */
    syncCursor:
      input.syncCursor !== undefined
        ? input.syncCursor
        : existing && existing.providerAccountId === input.providerAccountId
          ? existing.syncCursor
          : null,
    lastSyncAt: existing?.lastSyncAt ?? null,
    connectedAt: existing?.connectedAt ?? new Date().toISOString(),
    data: input.data ?? existing?.data ?? {},
  };

  return publicConnection(await backend().upsertConnection(record));
}

export async function listConnections(userId: string): Promise<Connection[]> {
  return (await backend().listConnections(userId)).map(publicConnection);
}

export async function findConnection(
  userId: string,
  provider: ConnectionProvider,
): Promise<Connection | null> {
  const record = await backend().findConnection(userId, provider);
  return record ? publicConnection(record) : null;
}

/**
 * The credentials, decrypted, for a worker that is about to call the provider.
 *
 * Deliberately a separate call from `findConnection`, so reaching for a token is
 * always a visible act at the call site. Returns null tokens when the record
 * cannot be decrypted — a rotated key, a corrupt row — and marks the connection
 * `needs_reauth` so the user is asked to reconnect rather than the sync failing
 * silently forever.
 */
export async function connectionSecrets(
  userId: string,
  provider: ConnectionProvider,
): Promise<{ connection: Connection; secrets: ConnectionSecrets } | null> {
  const record = await backend().findConnection(userId, provider);
  if (!record) return null;

  const accessToken = record.accessTokenEnc ? decryptSecret(record.accessTokenEnc) : null;
  const refreshToken = record.refreshTokenEnc
    ? decryptSecret(record.refreshTokenEnc)
    : null;

  const unreadable =
    (record.accessTokenEnc !== null && accessToken === null) ||
    (record.refreshTokenEnc !== null && refreshToken === null);

  let status = record.status;
  if (unreadable && status === "active") {
    await backend().upsertConnection({ ...record, status: "needs_reauth" });
    status = "needs_reauth";
  }

  return {
    connection: publicConnection({ ...record, status }),
    secrets: { accessToken, refreshToken },
  };
}

/**
 * Flag a connection as needing the user to reconnect.
 *
 * A separate call from `saveConnection`, which always writes `active` — that is
 * correct for the path it serves (a fresh grant is by definition active) and
 * wrong for this one. Setting the status through it silently did nothing, so a
 * dead refresh token left the UI reporting a healthy connection that had
 * stopped working.
 */
export async function markConnectionNeedsReauth(
  userId: string,
  provider: ConnectionProvider,
): Promise<void> {
  const record = await backend().findConnection(userId, provider);
  if (!record || record.status === 'needs_reauth') return;
  await backend().upsertConnection({ ...record, status: 'needs_reauth' });
}

export async function markConnectionSynced(
  userId: string,
  provider: ConnectionProvider,
  syncCursor: string | null,
): Promise<void> {
  const record = await backend().findConnection(userId, provider);
  if (!record) return;
  await backend().upsertConnection({
    ...record,
    syncCursor,
    lastSyncAt: new Date().toISOString(),
  });
}

export async function deleteConnection(
  userId: string,
  provider: ConnectionProvider,
): Promise<boolean> {
  return backend().deleteConnection(userId, provider);
}

/** Connections of a provider that have not synced since `before`. */
export async function dueConnections(
  provider: ConnectionProvider,
  before: Date,
  limit: number,
): Promise<Connection[]> {
  return (await backend().dueConnections(provider, before.toISOString(), limit)).map(
    publicConnection,
  );
}

/* -------------------------------------------------------------- Devices --- */

export interface IssuedDevice {
  device: DeviceToken;
  /** Returned once, at consent. Never stored, never recoverable. */
  exchangeCode: string;
}

/** How long the extension has to trade its code for a token. */
const EXCHANGE_TTL_MS = 5 * 60 * 1000;

function publicDevice(record: DeviceTokenRecord): DeviceToken {
  const { tokenHash, exchangeCodeHash, ...rest } = record;
  void tokenHash;
  void exchangeCodeHash;
  return rest;
}

/**
 * Record a consent and mint the one-time code the extension will exchange.
 *
 * The row starts with no token digest at all, so a consent that is never
 * exchanged is not a credential — it is a dead row that expires.
 */
export async function issueDeviceConsent(
  userId: string,
  label: string,
): Promise<IssuedDevice> {
  const exchangeCode = newOpaqueToken();
  const record: DeviceTokenRecord = {
    id: newId("dev"),
    userId,
    label: label.trim().slice(0, 80) || "Browser",
    tokenHash: null,
    exchangeCodeHash: hashToken(exchangeCode),
    exchangeExpiresAt: new Date(Date.now() + EXCHANGE_TTL_MS).toISOString(),
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
    revokedAt: null,
  };
  const saved = await backend().insertDeviceToken(record);
  return { device: publicDevice(saved), exchangeCode };
}

/**
 * Trade a one-time code for a bearer token.
 *
 * Single use and time-boxed: the code's digest is cleared in the same write
 * that sets the token's, so a replayed exchange finds nothing. Returns null for
 * every failure — unknown, expired, already used, revoked — because telling the
 * caller which one it was is free information for an attacker.
 */
export async function exchangeDeviceCode(
  code: string,
): Promise<{ token: string; device: DeviceToken } | null> {
  if (!code) return null;
  const record = await backend().findDeviceTokenByExchangeHash(hashToken(code));
  if (!record || record.revokedAt) return null;
  if (!record.exchangeExpiresAt || Date.parse(record.exchangeExpiresAt) < Date.now()) {
    return null;
  }

  const token = newOpaqueToken();
  const updated = await backend().updateDeviceToken(record.id, {
    tokenHash: hashToken(token),
    exchangeCodeHash: null,
    exchangeExpiresAt: null,
  });
  if (!updated) return null;

  return { token, device: publicDevice(updated) };
}

/**
 * The user behind a bearer token, or null.
 *
 * Looks up by digest, so a database disclosure yields nothing usable. Touching
 * `lastUsedAt` is what makes the device list in Settings honest about which
 * browsers are still sending.
 */
export async function userForDeviceToken(
  token: string,
): Promise<{ user: User; device: DeviceToken } | null> {
  if (!token) return null;
  const record = await backend().findDeviceTokenByTokenHash(hashToken(token));
  if (!record || !record.tokenHash || record.revokedAt) return null;

  const user = await backend().findUserById(record.userId);
  if (!user) return null;

  await backend().updateDeviceToken(record.id, {
    lastUsedAt: new Date().toISOString(),
  });

  return { user, device: publicDevice(record) };
}

export async function listDevices(userId: string): Promise<DeviceToken[]> {
  return (await backend().listDeviceTokens(userId)).map(publicDevice);
}

/**
 * Revoke a device.
 *
 * The row is kept with `revokedAt` set rather than deleted, so the user keeps a
 * record that the browser was once connected. The digest is cleared in the same
 * write — there is no reason to keep it once it can never authenticate again.
 */
export async function revokeDevice(userId: string, deviceId: string): Promise<boolean> {
  const devices = await backend().listDeviceTokens(userId);
  const target = devices.find((device) => device.id === deviceId);
  if (!target || target.revokedAt) return false;

  await backend().updateDeviceToken(deviceId, {
    revokedAt: new Date().toISOString(),
    tokenHash: null,
    exchangeCodeHash: null,
    exchangeExpiresAt: null,
  });
  return true;
}

/* ---------------------------------------------------------------- Leads --- */

export interface LeadInput {
  userId: string;
  origin: LeadOrigin;
  source: string | null;
  externalId: string | null;
  url: string | null;
  company: string | null;
  role: string | null;
  location: string | null;
  postedAt: string | null;
  text: string;
  title?: string;
  salary?: string | null;
  tags?: string[];
}

export interface LeadCapture {
  lead: JobLead;
  /** True when this text was already here — the caller should say so. */
  duplicate: boolean;
}

/**
 * Record a captured job, or return the one already recorded.
 *
 * Idempotent by design. The extension is a button someone can press twice, and
 * a saved search re-reads the same board every night, so "already have it" is
 * the normal case rather than an error. Two independent checks, because the
 * same posting arrives two different ways:
 *
 *   - the same URL or provider id, captured again
 *   - the same description reached through a different board, which is why the
 *     fingerprint is taken over normalised text rather than over the URL
 *
 * A duplicate that was previously dismissed is reopened, on the grounds that
 * deliberately capturing something again is a clearer statement of intent than
 * the dismissal that preceded it.
 */
export async function captureLead(input: LeadInput): Promise<LeadCapture> {
  const contentHash = input.text.trim() ? contentFingerprint(input.text) : null;

  const byExternal =
    input.source && input.externalId
      ? await backend().findLeadByExternalId(input.userId, input.source, input.externalId)
      : null;
  const existing =
    byExternal ??
    (contentHash ? await backend().findLeadByContentHash(input.userId, contentHash) : null);

  if (existing) {
    if (existing.status === "dismissed") {
      const revived = await backend().updateLead(existing.id, input.userId, {
        status: "new",
      });
      return { lead: revived ?? existing, duplicate: true };
    }
    return { lead: existing, duplicate: true };
  }

  const lead: JobLead = {
    id: newId("lead"),
    userId: input.userId,
    origin: input.origin,
    source: input.source,
    externalId: input.externalId,
    url: input.url,
    company: input.company,
    role: input.role,
    location: input.location,
    postedAt: input.postedAt,
    capturedAt: new Date().toISOString(),
    status: "new",
    analysisId: null,
    contentHash,
    data: {
      text: input.text,
      title: input.title,
      salary: input.salary ?? null,
      tags: input.tags ?? [],
    },
  };

  return { lead: await backend().insertLead(lead), duplicate: false };
}

export async function listLeads(
  userId: string,
  statuses: LeadStatus[] = ["new"],
): Promise<JobLead[]> {
  return backend().listLeads(userId, statuses);
}

export async function findLead(id: string, userId: string): Promise<JobLead | null> {
  return backend().findLead(id, userId);
}

export async function updateLead(
  id: string,
  userId: string,
  patch: Partial<Omit<JobLead, "id" | "userId">>,
): Promise<JobLead | null> {
  return backend().updateLead(id, userId, patch);
}

export async function deleteLead(id: string, userId: string): Promise<boolean> {
  return backend().deleteLead(id, userId);
}

/** How many jobs are waiting — the badge on the inbox. */
export async function countWaitingLeads(userId: string): Promise<number> {
  return (await backend().listLeads(userId, ["new"])).length;
}

/* ---------------------------------------------------------------- Queue --- */

export async function enqueueJob(
  kind: string,
  userId: string | null,
  payload: Record<string, unknown> = {},
  runAfter: Date = new Date(),
): Promise<QueuedJob> {
  return backend().enqueueJob({
    id: newId("job"),
    kind,
    userId,
    runAfter: runAfter.toISOString(),
    attempts: 0,
    status: "pending",
    lockedAt: null,
    lastError: null,
    payload,
    createdAt: new Date().toISOString(),
  });
}

export async function claimJobs(limit: number, staleLockMs: number): Promise<QueuedJob[]> {
  return backend().claimJobs(limit, staleLockMs);
}

export async function completeJob(
  id: string,
  status: QueuedJobStatus,
  error: string | null = null,
): Promise<void> {
  return backend().completeJob(id, status, error);
}

export async function releaseJob(id: string, runAfter: Date, error: string): Promise<void> {
  return backend().releaseJob(id, runAfter.toISOString(), error);
}

/* ------------------------------------------------------------ Searches --- */

/**
 * How long until a search runs again.
 *
 * Daily by default. A board that changes twice a week does not reward hourly
 * polling, and every request is made against somebody else's infrastructure for
 * free — the polite interval is the one that matches how often the answer
 * actually changes.
 */
const CADENCE_MS: Record<SearchCadence, number | null> = {
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
  paused: null,
};

export function nextRunFor(cadence: SearchCadence, from: Date = new Date()): string | null {
  const interval = CADENCE_MS[cadence];
  return interval === null ? null : new Date(from.getTime() + interval).toISOString();
}

export async function listSearches(userId: string): Promise<JobSearch[]> {
  return backend().listSearches(userId);
}

export async function findSearch(id: string, userId: string): Promise<JobSearch | null> {
  return backend().findSearch(id, userId);
}

/**
 * Start watching a company.
 *
 * The first run is scheduled immediately rather than a day out: someone who has
 * just added a company wants to know whether it worked, and a screen that says
 * "we'll look tomorrow" is indistinguishable from one that is broken.
 */
export async function addSearch(
  userId: string,
  company: string,
  titleKeywords: string[],
): Promise<JobSearch> {
  const label = company.trim().slice(0, 80);
  const search: JobSearch = {
    id: newId("srch"),
    userId,
    label,
    query: {
      kind: "company",
      company: label,
      source: null,
      boardToken: null,
      resolvedAt: null,
      titleKeywords: titleKeywords.map((word) => word.trim().toLowerCase()).filter(Boolean),
    },
    cadence: "daily",
    lastRunAt: null,
    lastResult: null,
    createdAt: new Date().toISOString(),
  };
  return backend().insertSearch(search, new Date().toISOString());
}

export async function updateSearch(
  id: string,
  userId: string,
  patch: Partial<Omit<JobSearch, "id" | "userId">>,
  nextRunAt?: string | null,
): Promise<JobSearch | null> {
  return backend().updateSearch(id, userId, patch, nextRunAt);
}

export async function deleteSearch(id: string, userId: string): Promise<boolean> {
  return backend().deleteSearch(id, userId);
}

export async function dueSearches(limit: number): Promise<JobSearch[]> {
  return backend().dueSearches(limit);
}

/* ------------------------------------------------------------- Calendar --- */

export async function upsertCalendarEvent(event: CalendarEvent): Promise<CalendarEvent> {
  return backend().upsertCalendarEvent(event);
}

/**
 * Upcoming interviews, soonest first.
 *
 * Anchored to an hour ago rather than to now, so an interview that has just
 * started does not vanish from the screen of the person sitting in it.
 */
export async function listUpcomingInterviews(userId: string): Promise<CalendarEvent[]> {
  const from = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  return backend().listCalendarEvents(userId, from);
}

export async function findCalendarEvent(
  id: string,
  userId: string,
): Promise<CalendarEvent | null> {
  return backend().findCalendarEvent(id, userId);
}

export async function updateCalendarEvent(
  id: string,
  userId: string,
  patch: Partial<Omit<CalendarEvent, "id" | "userId">>,
): Promise<CalendarEvent | null> {
  return backend().updateCalendarEvent(id, userId, patch);
}

export async function deleteCalendarEventByProviderId(
  connectionId: string,
  providerEventId: string,
): Promise<boolean> {
  return backend().deleteCalendarEventByProviderId(connectionId, providerEventId);
}

/**
 * Confirm that an interview belongs to an application.
 *
 * The only place a calendar event is allowed to write into somebody's
 * application, and it happens on an explicit click. Two things follow from the
 * confirmation, and both are things the product already had:
 *
 *   - a timeline entry, because an interview being booked is exactly the kind
 *     of thing the timeline exists to record;
 *   - the next action, so the dashboard starts pointing at preparation.
 *
 * The stage is advanced only *forward*. Someone whose application already says
 * "final" should not be dragged back to "interview" by a calendar entry — the
 * stage they set by hand is better information than an inference from an event
 * title.
 */
export async function confirmInterviewMatch(
  eventId: string,
  userId: string,
  applicationId: string,
): Promise<CalendarEvent | null> {
  const [event, application] = await Promise.all([
    backend().findCalendarEvent(eventId, userId),
    backend().findApplication(applicationId, userId),
  ]);
  if (!event || !application) return null;

  const updated = await backend().updateCalendarEvent(eventId, userId, {
    applicationId,
    matchState: "confirmed",
  });
  if (!updated) return null;

  const when = new Date(event.startsAt);
  const label = "Interview scheduled";
  const detail = when.toLocaleString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  });

  /* Do not write the same entry twice if a match is confirmed again. */
  const already = application.timeline.some(
    (entry) => entry.label === label && entry.detail === detail,
  );

  const order: Stage[] = [
    "saved",
    "preparing",
    "applied",
    "assessment",
    "interview",
    "final",
    "offer",
    "rejected",
  ];
  const forward =
    order.indexOf("interview") > order.indexOf(application.stage) &&
    application.stage !== "rejected";

  await backend().replaceApplication({
    ...application,
    stage: forward ? "interview" : application.stage,
    nextAction: `Prepare for the ${application.company} interview`,
    updatedAt: new Date().toISOString(),
    timeline: already
      ? application.timeline
      : [...application.timeline, { at: new Date().toISOString(), label, detail }],
  });

  return updated;
}

/** Say this interview is not for that application, and stop suggesting it. */
export async function ignoreInterviewMatch(
  eventId: string,
  userId: string,
): Promise<CalendarEvent | null> {
  return backend().updateCalendarEvent(eventId, userId, {
    applicationId: null,
    matchState: "ignored",
  });
}

export async function deleteCalendarEventsForConnection(
  connectionId: string,
): Promise<number> {
  return backend().deleteCalendarEventsForConnection(connectionId);
}
