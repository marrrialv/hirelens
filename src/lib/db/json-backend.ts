import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  AnalysisResult,
  Application,
  CalendarEvent,
  JobLead,
  JobSearch,
  QueuedJob,
  SimulationSession,
  User,
} from "@/lib/types";
import type {
  ConnectionRecord,
  DeviceTokenRecord,
  StorageBackend,
} from "./backend";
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
  /*
   * Integrations, kept at parity with Postgres on purpose.
   *
   * These could have been left out with the local backend throwing "not
   * supported", and that would have been half a day cheaper. It would also
   * mean every integration bug found locally was indistinguishable from the
   * backend simply not having the feature — which is the exact divergence
   * `backend.ts` argues the two implementations must never have.
   *
   * All four are optional so a database file written before this landed still
   * loads.
   */
  connections?: ConnectionRecord[];
  devices?: DeviceTokenRecord[];
  leads?: JobLead[];
  jobs?: QueuedJob[];
  searches?: (JobSearch & { nextRunAt: string | null })[];
  calendar?: CalendarEvent[];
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
  return {
    users: [],
    analyses: [],
    applications: [],
    simulations: [],
    connections: [],
    devices: [],
    leads: [],
    jobs: [],
    searches: [],
    calendar: [],
  };
}

async function load(): Promise<JsonDatabase> {
  try {
    const stat = await fs.stat(DATA_FILE);
    if (cache && stat.mtimeMs === cacheMtimeMs) return cache;

    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<JsonDatabase>;
    /*
     * Rows only. A hand edit that deletes an array element by index leaves
     * a `null` in its place, and every `find` that walks the table then
     * throws on `.email` — which took sign-in and sign-up down together.
     * The file is development-only and edited by hand, so it is read
     * defensively: anything that is not an object is dropped on load.
     */
    const rows = <T>(list: unknown): T[] =>
      Array.isArray(list) ? (list.filter((row) => row !== null && typeof row === "object") as T[]) : [];
    cache = {
      schemaVersion: parsed.schemaVersion ?? 1,
      users: rows(parsed.users),
      analyses: rows(parsed.analyses),
      applications: rows(parsed.applications),
      simulations: rows(parsed.simulations),
      connections: rows(parsed.connections),
      devices: rows(parsed.devices),
      leads: rows(parsed.leads),
      jobs: rows(parsed.jobs),
      searches: rows(parsed.searches),
      calendar: rows(parsed.calendar),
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
      db.connections = (db.connections ?? []).filter((c) => c.userId !== userId);
      db.devices = (db.devices ?? []).filter((d) => d.userId !== userId);
      db.leads = (db.leads ?? []).filter((l) => l.userId !== userId);
      db.jobs = (db.jobs ?? []).filter((j) => j.userId !== userId);
      db.searches = (db.searches ?? []).filter((s) => s.userId !== userId);
      db.calendar = (db.calendar ?? []).filter((e) => e.userId !== userId);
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

  /* -------------------------------------------------- Connections --- */

  async findConnection(userId, provider) {
    const db = await load();
    return (
      (db.connections ?? []).find(
        (c) => c.userId === userId && c.provider === provider,
      ) ?? null
    );
  },

  async listConnections(userId) {
    const db = await load();
    return (db.connections ?? []).filter((c) => c.userId === userId);
  },

  async upsertConnection(record) {
    return mutate((db) => {
      db.connections ??= [];
      const at = db.connections.findIndex(
        (c) => c.userId === record.userId && c.provider === record.provider,
      );
      if (at === -1) {
        db.connections.push(record);
        return record;
      }
      /* Matches the Postgres upsert: a refresh token is only replaced when the
         new grant actually carried one. Google omits it on re-consent. */
      const merged: ConnectionRecord = {
        ...record,
        id: db.connections[at].id,
        refreshTokenEnc: record.refreshTokenEnc ?? db.connections[at].refreshTokenEnc,
      };
      db.connections[at] = merged;
      return merged;
    });
  },

  async dueConnections(provider, before, limit) {
    const db = await load();
    return (db.connections ?? [])
      .filter(
        (c) =>
          c.provider === provider &&
          c.status === "active" &&
          (c.lastSyncAt === null || c.lastSyncAt < before),
      )
      .sort((a, b) => (a.lastSyncAt ?? "").localeCompare(b.lastSyncAt ?? ""))
      .slice(0, limit);
  },

  async deleteConnection(userId, provider) {
    return mutate((db) => {
      db.connections ??= [];
      const before = db.connections.length;
      db.connections = db.connections.filter(
        (c) => !(c.userId === userId && c.provider === provider),
      );
      return db.connections.length < before;
    });
  },

  /* ------------------------------------------------------ Devices --- */

  async insertDeviceToken(record) {
    return mutate((db) => {
      db.devices ??= [];
      db.devices.push(record);
      return record;
    });
  },

  async findDeviceTokenByTokenHash(hash) {
    const db = await load();
    return (db.devices ?? []).find((d) => d.tokenHash === hash) ?? null;
  },

  async findDeviceTokenByExchangeHash(hash) {
    const db = await load();
    return (db.devices ?? []).find((d) => d.exchangeCodeHash === hash) ?? null;
  },

  async listDeviceTokens(userId) {
    const db = await load();
    return (db.devices ?? [])
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async updateDeviceToken(id, patch) {
    return mutate((db) => {
      db.devices ??= [];
      const at = db.devices.findIndex((d) => d.id === id);
      if (at === -1) return null;
      db.devices[at] = { ...db.devices[at], ...patch };
      return db.devices[at];
    });
  },

  /* -------------------------------------------------------- Leads --- */

  async insertLead(lead) {
    return mutate((db) => {
      db.leads ??= [];
      db.leads.push(lead);
      return lead;
    });
  },

  async findLead(id, userId) {
    const db = await load();
    return (db.leads ?? []).find((l) => l.id === id && l.userId === userId) ?? null;
  },

  async findLeadByExternalId(userId, source, externalId) {
    const db = await load();
    return (
      (db.leads ?? []).find(
        (l) => l.userId === userId && l.source === source && l.externalId === externalId,
      ) ?? null
    );
  },

  async findLeadByContentHash(userId, contentHash) {
    const db = await load();
    return (
      (db.leads ?? []).find(
        (l) => l.userId === userId && l.contentHash === contentHash,
      ) ?? null
    );
  },

  async listLeads(userId, statuses) {
    const db = await load();
    return (db.leads ?? [])
      .filter((l) => l.userId === userId && statuses.includes(l.status))
      .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  },

  async updateLead(id, userId, patch) {
    return mutate((db) => {
      db.leads ??= [];
      const at = db.leads.findIndex((l) => l.id === id && l.userId === userId);
      if (at === -1) return null;
      db.leads[at] = { ...db.leads[at], ...patch };
      return db.leads[at];
    });
  },

  async deleteLead(id, userId) {
    return mutate((db) => {
      db.leads ??= [];
      const before = db.leads.length;
      db.leads = db.leads.filter((l) => !(l.id === id && l.userId === userId));
      return db.leads.length < before;
    });
  },

  /* -------------------------------------------------------- Queue --- */

  async enqueueJob(job) {
    return mutate((db) => {
      db.jobs ??= [];
      db.jobs.push(job);
      return job;
    });
  },

  /*
   * The single-process equivalent of `for update skip locked`.
   *
   * `mutate` already serialises writes behind one promise chain, so within a
   * process the claim is atomic. Across processes it is not — but the JSON
   * backend is refused in production, where that would matter.
   */
  async claimJobs(limit, staleLockMs) {
    return mutate((db) => {
      db.jobs ??= [];
      const now = Date.now();
      const due = db.jobs.filter((job) => {
        if (Date.parse(job.runAfter) > now) return false;
        if (job.status === "pending") return true;
        return (
          job.status === "running" &&
          job.lockedAt !== null &&
          Date.parse(job.lockedAt) < now - staleLockMs
        );
      });
      due.sort((a, b) => a.runAfter.localeCompare(b.runAfter));
      const claimed = due.slice(0, limit);
      for (const job of claimed) {
        job.status = "running";
        job.lockedAt = new Date(now).toISOString();
        job.attempts += 1;
      }
      return claimed.map((job) => ({ ...job }));
    });
  },

  async completeJob(id, status, error) {
    await mutate((db) => {
      const job = (db.jobs ?? []).find((j) => j.id === id);
      if (!job) return;
      job.status = status;
      job.lastError = error;
      job.lockedAt = null;
    });
  },

  async releaseJob(id, runAfter, error) {
    await mutate((db) => {
      const job = (db.jobs ?? []).find((j) => j.id === id);
      if (!job) return;
      job.status = "pending";
      job.runAfter = runAfter;
      job.lastError = error;
      job.lockedAt = null;
    });
  },

  /* ----------------------------------------------------- Calendar --- */

  async upsertCalendarEvent(event) {
    return mutate((db) => {
      db.calendar ??= [];
      const at = db.calendar.findIndex(
        (e) =>
          e.connectionId === event.connectionId &&
          e.providerEventId === event.providerEventId,
      );
      if (at === -1) {
        db.calendar.push(event);
        return event;
      }
      /* Matches Postgres: the person's decision survives a re-sync. */
      const merged: CalendarEvent = {
        ...event,
        id: db.calendar[at].id,
        applicationId: db.calendar[at].applicationId,
        matchState: db.calendar[at].matchState,
      };
      db.calendar[at] = merged;
      return merged;
    });
  },

  async listCalendarEvents(userId, from) {
    const db = await load();
    return (db.calendar ?? [])
      .filter((e) => e.userId === userId && e.startsAt >= from)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  },

  async findCalendarEvent(id, userId) {
    const db = await load();
    return (db.calendar ?? []).find((e) => e.id === id && e.userId === userId) ?? null;
  },

  async updateCalendarEvent(id, userId, patch) {
    return mutate((db) => {
      db.calendar ??= [];
      const at = db.calendar.findIndex((e) => e.id === id && e.userId === userId);
      if (at === -1) return null;
      db.calendar[at] = {
        ...db.calendar[at],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return db.calendar[at];
    });
  },

  async deleteCalendarEventByProviderId(connectionId, providerEventId) {
    return mutate((db) => {
      db.calendar ??= [];
      const before = db.calendar.length;
      db.calendar = db.calendar.filter(
        (e) => !(e.connectionId === connectionId && e.providerEventId === providerEventId),
      );
      return db.calendar.length < before;
    });
  },

  async deleteCalendarEventsForConnection(connectionId) {
    return mutate((db) => {
      db.calendar ??= [];
      const before = db.calendar.length;
      db.calendar = db.calendar.filter((e) => e.connectionId !== connectionId);
      return before - db.calendar.length;
    });
  },

  /* ----------------------------------------------------- Searches --- */

  async listSearches(userId) {
    const db = await load();
    return (db.searches ?? [])
      .filter((s) => s.userId === userId)
      .map(({ nextRunAt, ...rest }) => {
        void nextRunAt;
        return rest;
      });
  },

  async findSearch(id, userId) {
    const db = await load();
    const found = (db.searches ?? []).find((s) => s.id === id && s.userId === userId);
    if (!found) return null;
    const { nextRunAt, ...rest } = found;
    void nextRunAt;
    return rest;
  },

  async insertSearch(search, nextRunAt) {
    return mutate((db) => {
      db.searches ??= [];
      const existing = db.searches.find(
        (s) => s.userId === search.userId && s.label.toLowerCase() === search.label.toLowerCase(),
      );
      if (existing) {
        const { nextRunAt: _n, ...rest } = existing;
        void _n;
        return rest;
      }
      db.searches.push({ ...search, nextRunAt });
      return search;
    });
  },

  async updateSearch(id, userId, patch, nextRunAt) {
    return mutate((db) => {
      db.searches ??= [];
      const at = db.searches.findIndex((s) => s.id === id && s.userId === userId);
      if (at === -1) return null;
      db.searches[at] = {
        ...db.searches[at],
        ...patch,
        nextRunAt: nextRunAt !== undefined ? nextRunAt : db.searches[at].nextRunAt,
      };
      const { nextRunAt: _n, ...rest } = db.searches[at];
      void _n;
      return rest;
    });
  },

  async deleteSearch(id, userId) {
    return mutate((db) => {
      db.searches ??= [];
      const before = db.searches.length;
      db.searches = db.searches.filter((s) => !(s.id === id && s.userId === userId));
      return db.searches.length < before;
    });
  },

  async dueSearches(limit) {
    const db = await load();
    const now = Date.now();
    return (db.searches ?? [])
      .filter((s) => s.nextRunAt !== null && Date.parse(s.nextRunAt) <= now)
      .sort((a, b) => (a.nextRunAt ?? "").localeCompare(b.nextRunAt ?? ""))
      .slice(0, limit)
      .map(({ nextRunAt, ...rest }) => {
        void nextRunAt;
        return rest;
      });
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
