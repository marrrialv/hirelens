import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  AnalysisResult,
  Application,
  SimulationSession,
  User,
} from "@/lib/types";
import type { StorageBackend } from "./backend";
import { buildDemoDatabase, demoEnabled } from "@/lib/demo/seed";

/**
 * The single-file JSON backend.
 *
 * **Local development only.** This was the product's only storage, and on a
 * serverless host it loses data on every deploy and diverges between instances.
 * It survives because it makes the product runnable with zero infrastructure —
 * `git clone && npm run dev` and it works — which is worth keeping for
 * contributors and for offline work.
 *
 * `store.ts` refuses to select it in production. If you are reading this
 * because production data vanished, that guard was removed.
 *
 * Everything here is unchanged in behaviour from the original implementation:
 * the mtime-checked cache, the serialised write queue, and the
 * write-to-temp-then-rename that stops a crash mid-write truncating the file.
 */

/**
 * The document shape. Exported for the demo seeder, which is the only thing
 * outside this file that builds a whole database at once.
 */
export interface JsonDatabase {
  schemaVersion?: number;
  users: User[];
  analyses: AnalysisResult[];
  applications: Application[];
  simulations: SimulationSession[];
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "hirelens.json");

let cache: JsonDatabase | null = null;
/**
 * The mtime the cache was built from. Any other writer bumps the file's mtime,
 * so this is what stops a stale in-memory copy being served after someone
 * else's write.
 */
let cacheMtimeMs = -1;
/** Serialises writes so two concurrent requests cannot clobber the file. */
let writeQueue: Promise<unknown> = Promise.resolve();
/** Guards against several cold requests racing to seed. */
let seeding: Promise<JsonDatabase> | null = null;

function emptyDatabase(): JsonDatabase {
  return { users: [], analyses: [], applications: [], simulations: [] };
}

async function load(): Promise<JsonDatabase> {
  try {
    const stat = await fs.stat(DATA_FILE);
    if (cache && stat.mtimeMs === cacheMtimeMs) return cache;

    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<JsonDatabase>;
    cache = {
      schemaVersion: parsed.schemaVersion ?? 1,
      users: parsed.users ?? [],
      analyses: parsed.analyses ?? [],
      applications: parsed.applications ?? [],
      simulations: parsed.simulations ?? [],
    };
    cacheMtimeMs = stat.mtimeMs;
    return cache;
  } catch {
    /*
     * First run, or an unreadable file.
     *
     * Development starts from the demo dataset so the product is explorable
     * immediately; with the demo disabled it starts empty. See the note on
     * `demoEnabled()`.
     */
    seeding ??= (async () => {
      const seeded = demoEnabled()
        ? ((await buildDemoDatabase()) as unknown as JsonDatabase)
        : emptyDatabase();
      await persist(seeded);
      return seeded;
    })();
    cache = await seeding;
    seeding = null;
    return cache;
  }
}

async function persist(db: JsonDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  // Write-then-rename so a crash mid-write cannot truncate the database.
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);

  cache = db;
  cacheMtimeMs = (await fs.stat(DATA_FILE)).mtimeMs;
}

async function mutate<T>(fn: (db: JsonDatabase) => T | Promise<T>): Promise<T> {
  const run = writeQueue.then(async () => {
    const db = await load();
    const result = await fn(db);
    await persist(db);
    return result;
  });
  writeQueue = run.catch(() => undefined);
  return run;
}

/**
 * Per-analysis versions, kept beside the file.
 *
 * The Postgres schema has a `schema_version` column per analysis so migration
 * can be lazy. The JSON file has one version for the whole document, so this
 * maps the document version onto every analysis in it — which is exactly what
 * the old whole-file migration assumed anyway.
 */
async function documentVersion(): Promise<number> {
  const db = await load();
  return db.schemaVersion ?? 1;
}

export const jsonBackend: StorageBackend = {
  name: "json-file",

  /* ---------------------------------------------------------- Users --- */

  async findUserByEmail(email) {
    const db = await load();
    const needle = email.trim().toLowerCase();
    return db.users.find((user) => user.email.toLowerCase() === needle) ?? null;
  },

  async findUserById(id) {
    const db = await load();
    return db.users.find((user) => user.id === id) ?? null;
  },

  async insertUser(user) {
    return mutate((db) => {
      db.users.push(user);
      return user;
    });
  },

  async updateUser(id, patch) {
    return mutate((db) => {
      const user = db.users.find((entry) => entry.id === id);
      if (!user) return null;
      Object.assign(user, patch);
      return user;
    });
  },

  /* ------------------------------------------------------- Analyses --- */

  async insertAnalysis(analysis) {
    return mutate((db) => {
      db.analyses.push(analysis);
      return analysis;
    });
  },

  async findAnalysis(id, userId) {
    const db = await load();
    return (
      db.analyses.find((analysis) => analysis.id === id && analysis.userId === userId) ??
      null
    );
  },

  async listAnalyses(userId) {
    const db = await load();
    return db.analyses
      .filter((analysis) => analysis.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /* --------------------------------------------------- Applications --- */

  async listApplications(userId) {
    const db = await load();
    return db.applications
      .filter((application) => application.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async findApplication(id, userId) {
    const db = await load();
    return (
      db.applications.find(
        (application) => application.id === id && application.userId === userId,
      ) ?? null
    );
  },

  async insertApplication(application) {
    return mutate((db) => {
      db.applications.push(application);
      return application;
    });
  },

  async replaceApplication(application) {
    return mutate((db) => {
      const index = db.applications.findIndex(
        (entry) => entry.id === application.id && entry.userId === application.userId,
      );
      if (index === -1) return null;
      db.applications[index] = application;
      return application;
    });
  },

  async deleteApplication(id, userId) {
    return mutate((db) => {
      const index = db.applications.findIndex(
        (application) => application.id === id && application.userId === userId,
      );
      if (index === -1) return false;
      db.applications.splice(index, 1);
      return true;
    });
  },

  /* ---------------------------------------------------- Simulations --- */

  async upsertSimulation(session) {
    return mutate((db) => {
      const index = db.simulations.findIndex((entry) => entry.id === session.id);
      if (index === -1) db.simulations.push(session);
      else db.simulations[index] = session;
      return session;
    });
  },

  async findSimulation(id, userId) {
    const db = await load();
    return (
      db.simulations.find((session) => session.id === id && session.userId === userId) ??
      null
    );
  },

  async listSimulations(userId) {
    const db = await load();
    return db.simulations
      .filter((session) => session.userId === userId)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  },

  /* -------------------------------------------------------- Account --- */

  async deleteAccount(userId) {
    await mutate((db) => {
      db.users = db.users.filter((user) => user.id !== userId);
      db.analyses = db.analyses.filter((analysis) => analysis.userId !== userId);
      db.applications = db.applications.filter(
        (application) => application.userId !== userId,
      );
      db.simulations = db.simulations.filter((session) => session.userId !== userId);
    });
  },

  /* ------------------------------------------------------ Migration --- */

  async findStaleAnalyses(version, limit) {
    if ((await documentVersion()) >= version) return [];
    const db = await load();
    return db.analyses
      .slice()
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(0, limit)
      .map((analysis) => ({ analysis, userId: analysis.userId }));
  },

  async replaceAnalysis(analysis) {
    await mutate((db) => {
      const index = db.analyses.findIndex((entry) => entry.id === analysis.id);
      if (index === -1) return;
      db.analyses[index] = analysis;
    });
  },

  async allAnalysesCurrent(version) {
    return (await documentVersion()) >= version;
  },
};

/**
 * Stamp the document as fully migrated.
 *
 * Only meaningful for this backend — Postgres records a version per analysis,
 * so there is nothing document-wide to stamp.
 */
export async function markJsonDocumentMigrated(version: number): Promise<void> {
  await mutate((db) => {
    db.schemaVersion = version;
  });
}

/** Refresh the denormalised fields an application copies from its analysis. */
export async function refreshJsonApplications(): Promise<void> {
  await mutate((db) => {
    const byId = new Map(db.analyses.map((analysis) => [analysis.id, analysis]));
    for (const application of db.applications) {
      const analysis = application.analysisId ? byId.get(application.analysisId) : null;
      if (!analysis) continue;
      application.company = analysis.job.company;
      application.role = analysis.job.title;
      application.location = analysis.job.location;
      application.score = analysis.score;
    }
  });
}
