import "server-only";
import { Pool, type PoolClient } from "pg";
import type {
  AnalysisResult,
  Application,
  SimulationSession,
  User,
} from "@/lib/types";
import type { StorageBackend } from "./backend";

/**
 * The Postgres backend.
 *
 * ## Why this exists
 *
 * The product stored everything in one JSON file on local disk. On any
 * serverless host the filesystem is ephemeral and per-instance: a deploy wipes
 * every account and CV, and two instances serve divergent copies of the truth.
 * A fresh boot with no file even seeded a fictional demo dataset and served it
 * as real.
 *
 * ## Connection handling
 *
 * One pool per process, created lazily and cached on `globalThis` so Next's dev
 * server does not open a new pool on every hot reload until Postgres refuses
 * connections.
 *
 * The pool is deliberately small. Serverless runtimes scale by process, so a
 * generous per-process pool multiplies into hundreds of connections against a
 * database that permits a few dozen. Point `DATABASE_URL` at Supabase's pooler
 * (port 6543) in production and this stays comfortable.
 *
 * Every query goes through `pool.query(text, values)` with positional
 * parameters and no named prepared statements, which is what keeps this
 * compatible with pgbouncer in transaction mode.
 */

const globalForPool = globalThis as unknown as { __hirelensPool?: Pool };

function pool(): Pool {
  if (globalForPool.__hirelensPool) return globalForPool.__hirelensPool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set — the Postgres backend cannot start.");
  }

  const created = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    // Hosted Postgres terminates TLS at a proxy with a certificate chain the
    // Node bundle does not carry. This is the documented configuration for
    // Supabase and Neon connection strings.
    ssl: connectionString.includes("localhost") ? undefined : { rejectUnauthorized: false },
  });

  created.on("error", (error) => {
    // An idle client erroring must not take the process down.
    console.error("[hirelens] idle postgres client error:", error);
  });

  globalForPool.__hirelensPool = created;
  return created;
}

async function query<T = unknown>(text: string, values: unknown[] = []): Promise<T[]> {
  const result = await pool().query(text, values);
  return result.rows as T[];
}

/* ------------------------------------------------------------ Row shapes --- */

interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string | null;
  provider: string;
  created_at: Date;
  onboarded: boolean;
  plan: string;
  profile: User["profile"];
  cv: User["cv"];
}

/**
 * `timestamptz` comes back as a Date; the app's types are ISO strings
 * throughout. Converting here rather than at every call site is what keeps the
 * two backends interchangeable.
 */
function toUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    passwordHash: row.password_hash,
    provider: row.provider as User["provider"],
    createdAt: new Date(row.created_at).toISOString(),
    onboarded: row.onboarded,
    plan: row.plan as User["plan"],
    profile: row.profile ?? null,
    cv: row.cv ?? null,
  };
}

const USER_COLUMNS = `id, email, name, password_hash, provider, created_at, onboarded, plan, profile, cv`;

/* ------------------------------------------------------------- Backend --- */

export const postgresBackend: StorageBackend = {
  name: "postgres",

  /* ---------------------------------------------------------- Users --- */

  async findUserByEmail(email) {
    const rows = await query<UserRow>(
      `select ${USER_COLUMNS} from users where email = $1 limit 1`,
      [email.trim().toLowerCase()],
    );
    return rows[0] ? toUser(rows[0]) : null;
  },

  async findUserById(id) {
    const rows = await query<UserRow>(
      `select ${USER_COLUMNS} from users where id = $1 limit 1`,
      [id],
    );
    return rows[0] ? toUser(rows[0]) : null;
  },

  async insertUser(user) {
    await query(
      `insert into users (id, email, name, password_hash, provider, created_at, onboarded, plan, profile, cv)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        user.id,
        user.email.trim().toLowerCase(),
        user.name,
        user.passwordHash,
        user.provider,
        user.createdAt,
        user.onboarded,
        user.plan,
        user.profile ?? null,
        user.cv ?? null,
      ],
    );
    return user;
  },

  /**
   * Patch update.
   *
   * Only the keys present in `patch` are written, so two concurrent requests
   * touching different fields — an upload setting `cv`, a plan change setting
   * `plan` — cannot overwrite each other with a stale whole-row copy. The JSON
   * backend gets this for free via `Object.assign` on a serialised queue; here
   * it has to be built, and it is the reason this is not a simple `update ...
   * set everything`.
   */
  async updateUser(id, patch) {
    const columns: Record<string, unknown> = {};
    if ("email" in patch) columns.email = patch.email?.trim().toLowerCase();
    if ("name" in patch) columns.name = patch.name;
    if ("passwordHash" in patch) columns.password_hash = patch.passwordHash;
    if ("provider" in patch) columns.provider = patch.provider;
    if ("onboarded" in patch) columns.onboarded = patch.onboarded;
    if ("plan" in patch) columns.plan = patch.plan;
    if ("profile" in patch) columns.profile = patch.profile ?? null;
    if ("cv" in patch) columns.cv = patch.cv ?? null;

    const keys = Object.keys(columns);
    if (!keys.length) return this.findUserById(id);

    const assignments = keys.map((key, index) => `${key} = $${index + 2}`).join(", ");
    const rows = await query<UserRow>(
      `update users set ${assignments} where id = $1 returning ${USER_COLUMNS}`,
      [id, ...keys.map((key) => columns[key])],
    );
    return rows[0] ? toUser(rows[0]) : null;
  },

  /* ------------------------------------------------------- Analyses --- */

  async insertAnalysis(analysis, schemaVersion) {
    await query(
      `insert into analyses (id, user_id, created_at, schema_version, data)
       values ($1, $2, $3, $4, $5)`,
      [analysis.id, analysis.userId, analysis.createdAt, schemaVersion, analysis],
    );
    return analysis;
  },

  async findAnalysis(id, userId) {
    const rows = await query<{ data: AnalysisResult }>(
      `select data from analyses where id = $1 and user_id = $2 limit 1`,
      [id, userId],
    );
    return rows[0]?.data ?? null;
  },

  async listAnalyses(userId) {
    const rows = await query<{ data: AnalysisResult }>(
      `select data from analyses where user_id = $1 order by created_at desc`,
      [userId],
    );
    return rows.map((row) => row.data);
  },

  /* --------------------------------------------------- Applications --- */

  async listApplications(userId) {
    const rows = await query<{ data: Application }>(
      `select data from applications where user_id = $1 order by updated_at desc`,
      [userId],
    );
    return rows.map((row) => row.data);
  },

  async findApplication(id, userId) {
    const rows = await query<{ data: Application }>(
      `select data from applications where id = $1 and user_id = $2 limit 1`,
      [id, userId],
    );
    return rows[0]?.data ?? null;
  },

  async insertApplication(application) {
    await query(
      `insert into applications (id, user_id, analysis_id, stage, updated_at, data)
       values ($1, $2, $3, $4, $5, $6)`,
      [
        application.id,
        application.userId,
        application.analysisId ?? null,
        application.stage,
        application.updatedAt,
        application,
      ],
    );
    return application;
  },

  async replaceApplication(application) {
    const rows = await query<{ data: Application }>(
      `update applications
          set analysis_id = $3, stage = $4, updated_at = $5, data = $6
        where id = $1 and user_id = $2
        returning data`,
      [
        application.id,
        application.userId,
        application.analysisId ?? null,
        application.stage,
        application.updatedAt,
        application,
      ],
    );
    return rows[0]?.data ?? null;
  },

  async deleteApplication(id, userId) {
    const rows = await query<{ id: string }>(
      `delete from applications where id = $1 and user_id = $2 returning id`,
      [id, userId],
    );
    return rows.length > 0;
  },

  /* ---------------------------------------------------- Simulations --- */

  async upsertSimulation(session) {
    await query(
      `insert into simulations (id, user_id, analysis_id, started_at, data)
       values ($1, $2, $3, $4, $5)
       on conflict (id) do update set data = excluded.data, analysis_id = excluded.analysis_id`,
      [session.id, session.userId, session.analysisId ?? null, session.startedAt, session],
    );
    return session;
  },

  async findSimulation(id, userId) {
    const rows = await query<{ data: SimulationSession }>(
      `select data from simulations where id = $1 and user_id = $2 limit 1`,
      [id, userId],
    );
    return rows[0]?.data ?? null;
  },

  async listSimulations(userId) {
    const rows = await query<{ data: SimulationSession }>(
      `select data from simulations where user_id = $1 order by started_at desc`,
      [userId],
    );
    return rows.map((row) => row.data);
  },

  /* -------------------------------------------------------- Account --- */

  /**
   * Hard delete, in one transaction.
   *
   * The foreign keys cascade, so deleting the user is sufficient — but the
   * explicit deletes stay because they make the guarantee legible from this
   * file rather than from a schema someone has to go and read, and the privacy
   * policy promises exactly this list.
   */
  async deleteAccount(userId) {
    const client: PoolClient = await pool().connect();
    try {
      await client.query("begin");
      await client.query("delete from simulations where user_id = $1", [userId]);
      await client.query("delete from applications where user_id = $1", [userId]);
      await client.query("delete from analyses where user_id = $1", [userId]);
      await client.query("delete from users where id = $1", [userId]);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  },

  /* ------------------------------------------------------ Migration --- */

  async findStaleAnalyses(version, limit) {
    const rows = await query<{ data: AnalysisResult; user_id: string }>(
      `select data, user_id from analyses
        where schema_version < $1
        order by created_at asc
        limit $2`,
      [version, limit],
    );
    return rows.map((row) => ({ analysis: row.data, userId: row.user_id }));
  },

  async replaceAnalysis(analysis, schemaVersion) {
    await query(
      `update analyses set data = $2, schema_version = $3 where id = $1`,
      [analysis.id, analysis, schemaVersion],
    );
  },

  async allAnalysesCurrent(version) {
    const rows = await query<{ stale: string }>(
      `select count(*)::text as stale from analyses where schema_version < $1`,
      [version],
    );
    return Number(rows[0]?.stale ?? 0) === 0;
  },
};

/** Used by the health check and the migration script. */
export async function pingDatabase(): Promise<void> {
  await query("select 1");
}
