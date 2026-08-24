import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  AnalysisResult,
  Application,
  SimulationSession,
  Stage,
  User,
} from "@/lib/types";
import { buildDemoDatabase, demoEnabled } from "@/lib/demo/seed";

/**
 * A new, empty store, already stamped with the current schema version.
 *
 * Stamping matters: an unstamped database reads as version 1 and sends the
 * first request of a fresh deployment through the full migration path, which
 * rebuilds every analysis it finds. There are none to rebuild, so the work is
 * wasted, but the version would also never advance past 1.
 */
function emptyDatabase(): Database {
  return {
    schemaVersion: SCHEMA_VERSION,
    users: [],
    analyses: [],
    applications: [],
    simulations: [],
  };
}

/**
 * Persistence.
 *
 * A single JSON document on disk, behind a repository interface. This keeps the
 * product runnable with zero infrastructure while confining every storage
 * concern to this file — swapping in Postgres/Supabase means reimplementing the
 * exported functions below and nothing else. No route, component or service
 * touches the file system directly.
 */

export interface Database {
  /**
   * Bumped whenever the shape of a stored `AnalysisResult` changes.
   *
   * Analyses are derived data — the listing text and the parsed CV that
   * produced them are both still on disk — so a version mismatch is recoverable
   * rather than fatal: `migrate()` re-runs the current pipeline over the
   * original inputs instead of rendering a record with fields the UI now
   * expects and the file does not have.
   */
  schemaVersion?: number;
  users: User[];
  analyses: AnalysisResult[];
  applications: Application[];
  simulations: SimulationSession[];
}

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
 *    each scored as a gap. Fixing the parser alone changed nothing for anyone
 *    who had already run an analysis, because the page renders what was saved.
 * 9: application rows are refreshed from their rebuilt analysis. Every previous
 *    migration rebuilt the analyses and left the denormalised copies on the
 *    application untouched, so seven versions of parser and scoring fixes never
 *    reached the applications list. On the development dataset 13 of 19 rows
 *    disagreed with their own analysis — three by roughly 50 points.
 * 10: compensation and benefits lines are no longer mined for requirements, and
 *    a preposition left at the front of a split item is stripped. A Spotify
 *    listing produced `Compensation`, `Competitive`, `based on level` and
 *    `location` as requirements; a Stripe one produced `around consistency`.
 *    All five were scored as gaps the candidate had failed to evidence.
 *    Also regenerates interview questions: credentials are no longer templated
 *    into "how have you worked with X" (the simulator opened by asking how the
 *    candidate had worked with a Bachelor's degree), and multi-word requirements
 *    are quoted so the sentence stays grammatical.
 * 11: credentials get credential advice. Version 10 stopped credentials being
 *    templated into interview questions but left the *recommendation* templates
 *    alone, and those assume the requirement is something you did — so a
 *    missing degree produced "If you have used Master's Degree in Finance,
 *    Economics, Accounting or Financial engineering — a migration, a project,
 *    an on-call rotation — add it with the specifics" as the single highest
 *    recommendation on the dashboard. Advice is stored on the analysis, so the
 *    fix only reaches an existing one by rebuilding it.
 * 12: credentials are matched against the education section instead of against
 *    role wording. Version 11 fixed what the product *said* about a credential
 *    and left the underlying match wrong: asked for a "Master's Degree in
 *    Finance, Economics, Accounting or Financial engineering", the phrase
 *    matcher matched the bullet "Assisted audit teams with testing financial
 *    controls, account reconciliations and supporting documentation" and
 *    recorded the degree as "Named in your CV". The candidate held no such
 *    degree. Asserting a qualification someone does not have is the worst
 *    error this product can make, and every stored analysis that hit it needs
 *    rebuilding.
 * 13: recommendations carry the requirement they are about. The analysis page
 *    used to recover that pairing by searching the recommendation's own prose
 *    for a requirement's name and taking the longest match — but that prose
 *    quotes the listing's whole sentence and lists every affected skill, so it
 *    routinely picked a requirement the advice had nothing to do with. Stored
 *    analyses render "Move PostgreSQL out of your skills list" under the
 *    heading *data modelling*, and the data-modelling advice under *NATS or
 *    comparable streaming platform*. Anyone following their plan edits the
 *    wrong line of their CV, so every stored analysis needs rebuilding.
 */
export const SCHEMA_VERSION = 13;

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "hirelens.json");

let cache: Database | null = null;
/**
 * The mtime the cache was built from. Any writer — another module graph in dev,
 * another worker in production — bumps the file's mtime, so this is what stops
 * a stale in-memory copy being served after someone else's write.
 */
let cacheMtimeMs = -1;
/** Serialises writes so two concurrent requests cannot clobber the file. */
let writeQueue: Promise<unknown> = Promise.resolve();
/** Guards against several cold requests racing to seed the demo dataset. */
let seeding: Promise<Database> | null = null;
/** The same guard for the migration path, which is equally expensive. */
let migrating: Promise<Database> | null = null;

/**
 * Bring stored analyses up to the current engine.
 *
 * Every analysis keeps the raw listing text it was built from, and every user
 * keeps their parsed CV, so the honest fix for a schema change is to re-run the
 * pipeline rather than to patch fields in or throw the record away. An analysis
 * whose author no longer has a CV on file cannot be rebuilt and is dropped —
 * along with the application row pointing at it, so the UI never links to a
 * result that isn't there.
 */
async function migrate(db: Database): Promise<Database> {
  const { runAnalysis } = await import("@/lib/analysis/run");
  const { parseCv } = await import("@/lib/parsing/cv-parser");

  /*
   * Re-parse every stored CV before rebuilding anything.
   *
   * `user.cv.parsed` is frozen at upload time, so a parser improvement never
   * reaches anyone who already uploaded — their `quantifiedRatio`, skills and
   * role bullets stay at whatever the parser produced that day. When the
   * quantity detector was widened, every existing user would have kept being
   * told to "put a number on" bullets that already had one.
   *
   * The raw text is kept precisely so this is possible. Re-parsing is cheap and
   * deterministic; if it throws, the old parse is left alone.
   */
  const users = db.users.map((user) => {
    if (!user.cv?.text) return user;
    try {
      return { ...user, cv: { ...user.cv, parsed: parseCv(user.cv.text, user.cv.fileName) } };
    } catch (error) {
      console.warn(`[hirelens] could not re-parse CV for ${user.id}:`, error);
      return user;
    }
  });

  const byUser = new Map(users.map((user) => [user.id, user]));
  const rebuilt: AnalysisResult[] = [];
  let allSucceeded = true;

  for (const analysis of db.analyses) {
    const user = byUser.get(analysis.userId);
    if (!user?.cv) {
      // Nothing to rebuild from. Keep the record rather than deleting the
      // user's history; the version stays behind so it is retried if they
      // upload a CV again.
      rebuilt.push(analysis);
      allSucceeded = false;
      continue;
    }
    try {
      rebuilt.push({
        ...(await runAnalysis({
          id: analysis.id,
          userId: analysis.userId,
          cv: user.cv.parsed,
          jobText: analysis.job.raw,
          sourceUrl: analysis.job.sourceUrl,
          // Migration must not depend on a network call or an API key.
          useModel: false,
        })),
        createdAt: analysis.createdAt,
      });
    } catch (error) {
      // A failed rebuild is a bug in the pipeline, not a reason to destroy the
      // user's data. Keep the old record and leave the schema version alone so
      // the migration runs again once the bug is fixed.
      console.warn(`[hirelens] could not migrate analysis ${analysis.id}:`, error);
      rebuilt.push(analysis);
      allSucceeded = false;
    }
  }

  /*
   * Applications carry a *copy* of their analysis, and it has to be refreshed.
   *
   * `company`, `role`, `location` and `score` are denormalised onto the
   * application row at creation time so the list can render without loading
   * twenty analyses. That is a reasonable trade — but nothing was updating those
   * copies when the analyses beneath them were rebuilt, so every parser and
   * scoring improvement reached the analysis page and stopped there.
   *
   * The drift this produced was not cosmetic. On a real dataset, 13 of 19
   * applications disagreed with their own analysis, three of them by around 50
   * points — the list said 27 while the analysis said 79. Both numbers were
   * rendered as "application strength" a few hundred pixels apart.
   *
   * Only the derived fields are touched. `stage`, `nextAction`, `notes`,
   * `appliedAt` and `timeline` are the user's own and are preserved exactly;
   * `nextAction` in particular is seeded from the analysis but editable
   * afterwards, so overwriting it would silently discard what someone typed.
   */
  const analysisById = new Map(rebuilt.map((analysis) => [analysis.id, analysis]));
  const applications = db.applications.map((application) => {
    const analysis = application.analysisId
      ? analysisById.get(application.analysisId)
      : null;
    if (!analysis) return application;
    return {
      ...application,
      company: analysis.job.company,
      role: analysis.job.title,
      location: analysis.job.location,
      score: analysis.score,
    };
  });

  return {
    ...db,
    users,
    schemaVersion: allSucceeded ? SCHEMA_VERSION : db.schemaVersion,
    analyses: rebuilt,
    applications,
  };
}

async function load(): Promise<Database> {
  try {
    const stat = await fs.stat(DATA_FILE);
    if (cache && stat.mtimeMs === cacheMtimeMs) return cache;

    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<Database>;
    const db: Database = {
      schemaVersion: parsed.schemaVersion ?? 1,
      users: parsed.users ?? [],
      analyses: parsed.analyses ?? [],
      applications: parsed.applications ?? [],
      simulations: parsed.simulations ?? [],
    };

    if (db.schemaVersion !== SCHEMA_VERSION) {
      migrating ??= (async () => {
        const migrated = await migrate(db);
        await persist(migrated);
        return migrated;
      })();
      cache = await migrating;
      migrating = null;
      return cache;
    }

    cache = db;
    cacheMtimeMs = stat.mtimeMs;
    return cache;
  } catch {
    /*
     * First run, or an unreadable file.
     *
     * In development this starts from the demo dataset so the product is
     * explorable immediately. In production it starts **empty**: a fresh
     * deployment used to seed itself with a fictional candidate, two invented
     * analyses and a shared Pro account, and then serve them as real records to
     * the first person who signed in.
     *
     * `demoEnabled()` is the single gate — see the note on it in `demo/seed.ts`.
     */
    seeding ??= (async () => {
      const seeded = demoEnabled() ? await buildDemoDatabase() : emptyDatabase();
      await persist(seeded);
      return seeded;
    })();
    cache = await seeding;
    seeding = null;
    return cache;
  }
}

async function persist(db: Database): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  // Write-then-rename so a crash mid-write cannot truncate the database.
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);

  // Adopt the written file as the cached version, so the next read is a hit
  // rather than an immediate re-parse of what we just wrote.
  cache = db;
  cacheMtimeMs = (await fs.stat(DATA_FILE)).mtimeMs;
}

async function mutate<T>(fn: (db: Database) => T | Promise<T>): Promise<T> {
  const run = writeQueue.then(async () => {
    const db = await load();
    const result = await fn(db);
    await persist(db);
    return result;
  });
  // Keep the chain alive even if this mutation rejects.
  writeQueue = run.catch(() => undefined);
  return run;
}

/* --------------------------------------------------------------- Users --- */

export async function findUserByEmail(email: string): Promise<User | null> {
  const db = await load();
  const needle = email.trim().toLowerCase();
  return db.users.find((user) => user.email.toLowerCase() === needle) ?? null;
}

export async function findUserById(id: string): Promise<User | null> {
  const db = await load();
  return db.users.find((user) => user.id === id) ?? null;
}

export async function insertUser(user: User): Promise<User> {
  return mutate((db) => {
    db.users.push(user);
    return user;
  });
}

export async function updateUser(
  id: string,
  patch: Partial<Omit<User, "id">>,
): Promise<User | null> {
  return mutate((db) => {
    const user = db.users.find((entry) => entry.id === id);
    if (!user) return null;
    Object.assign(user, patch);
    return user;
  });
}

/* ------------------------------------------------------------ Analyses --- */

export async function insertAnalysis(analysis: AnalysisResult): Promise<AnalysisResult> {
  return mutate((db) => {
    db.analyses.push(analysis);
    return analysis;
  });
}

export async function findAnalysis(
  id: string,
  userId: string,
): Promise<AnalysisResult | null> {
  const db = await load();
  return (
    db.analyses.find((analysis) => analysis.id === id && analysis.userId === userId) ?? null
  );
}

export async function listAnalyses(userId: string): Promise<AnalysisResult[]> {
  const db = await load();
  return db.analyses
    .filter((analysis) => analysis.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Analyses this month, used to enforce the free-plan limit. */
export async function countAnalysesThisMonth(userId: string): Promise<number> {
  const analyses = await listAnalyses(userId);
  const since = new Date();
  since.setDate(1);
  since.setHours(0, 0, 0, 0);
  return analyses.filter((analysis) => new Date(analysis.createdAt) >= since).length;
}

/* -------------------------------------------------------- Applications --- */

export async function listApplications(userId: string): Promise<Application[]> {
  const db = await load();
  return db.applications
    .filter((application) => application.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function findApplication(
  id: string,
  userId: string,
): Promise<Application | null> {
  const db = await load();
  return (
    db.applications.find(
      (application) => application.id === id && application.userId === userId,
    ) ?? null
  );
}

export async function insertApplication(application: Application): Promise<Application> {
  return mutate((db) => {
    db.applications.push(application);
    return application;
  });
}

export async function updateApplication(
  id: string,
  userId: string,
  patch: Partial<Pick<Application, "stage" | "notes" | "nextAction" | "appliedAt">>,
): Promise<Application | null> {
  return mutate((db) => {
    const application = db.applications.find(
      (entry) => entry.id === id && entry.userId === userId,
    );
    if (!application) return null;

    const now = new Date().toISOString();
    if (patch.stage && patch.stage !== application.stage) {
      application.timeline.push({
        at: now,
        label: `Moved to ${patch.stage}`,
        detail: null,
      });
      if (patch.stage === "applied" && !application.appliedAt) {
        application.appliedAt = now;
      }
    }
    Object.assign(application, patch);
    application.updatedAt = now;
    return application;
  });
}

export async function deleteApplication(id: string, userId: string): Promise<boolean> {
  return mutate((db) => {
    const index = db.applications.findIndex(
      (application) => application.id === id && application.userId === userId,
    );
    if (index === -1) return false;
    db.applications.splice(index, 1);
    return true;
  });
}

/* --------------------------------------------------------- Simulations --- */

export async function upsertSimulation(
  session: SimulationSession,
): Promise<SimulationSession> {
  return mutate((db) => {
    const index = db.simulations.findIndex((entry) => entry.id === session.id);
    if (index === -1) db.simulations.push(session);
    else db.simulations[index] = session;
    return session;
  });
}

export async function findSimulation(
  id: string,
  userId: string,
): Promise<SimulationSession | null> {
  const db = await load();
  return (
    db.simulations.find((session) => session.id === id && session.userId === userId) ?? null
  );
}

export async function listSimulations(userId: string): Promise<SimulationSession[]> {
  const db = await load();
  return db.simulations
    .filter((session) => session.userId === userId)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

/* --------------------------------------------------------- Account ops --- */

/** Hard delete, used by Settings → Delete account. */
export async function deleteAccount(userId: string): Promise<void> {
  await mutate((db) => {
    db.users = db.users.filter((user) => user.id !== userId);
    db.analyses = db.analyses.filter((analysis) => analysis.userId !== userId);
    db.applications = db.applications.filter(
      (application) => application.userId !== userId,
    );
    db.simulations = db.simulations.filter((session) => session.userId !== userId);
  });
}

/* ---------------------------------------------------------- Analytics --- */

export interface SearchStats {
  applications: number;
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
    ? Math.round(scored.reduce((total, application) => total + application.score, 0) / scored.length)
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

    if (high.length >= 2 && low.length >= 2 && lowRate > 0 && highRate > lowRate) {
      insights.push(
        `Applications you scored above 80 are converting to interviews ${(highRate / lowRate).toFixed(1)}× more often than those below 70.`,
      );
    }
    if (interviews > 0 && applications.length > 0) {
      const conversion = Math.round((interviews / applications.length) * 100);
      insights.push(
        conversion < 25
          ? `${conversion}% of your applications reach an interview. The bottleneck is at the application stage, not the interview stage.`
          : `${conversion}% of your applications reach an interview, which is a healthy rate — focus your effort on interview preparation.`,
      );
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
    interviews,
    offers,
    averageScore,
    insights,
    hasEnoughData,
    trend: trend.length >= 3 ? trend : [],
    trendDelta,
  };
}
