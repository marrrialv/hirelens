import "server-only";
import { Pool, type PoolClient } from "pg";
import type {
  AnalysisResult,
  Application,
  CalendarEvent,
  Connection,
  ConnectionProvider,
  JobLead,
  JobSearch,
  LeadStatus,
  QueuedJob,
  SimulationSession,
  User,
} from "@/lib/types";
import type {
  ConnectionRecord,
  DeviceTokenRecord,
  StorageBackend,
} from "./backend";
import { reportError } from "@/lib/observability";
import { databaseUrl } from "./url";
import { SCHEMA_TABLES } from "./tables";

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

  const connectionString = databaseUrl();
  if (!connectionString) {
    throw new Error("DATABASE_URL (or POSTGRES_URL) is not set — the Postgres backend cannot start.");
  }

  const created = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    // No query here should take seconds; one that does is stuck, and holding
    // one of five connections until the function times out starves the rest.
    // Client-side on purpose: `statement_timeout` is sent as a startup
    // parameter, which transaction-mode poolers can refuse outright.
    query_timeout: 15_000,
    // Hosted Postgres terminates TLS at a proxy with a certificate chain the
    // Node bundle does not carry. This is the documented configuration for
    // Supabase and Neon connection strings.
    ssl: connectionString.includes("localhost") ? undefined : { rejectUnauthorized: false },
  });

  created.on("error", (error) => {
    // An idle client erroring must not take the process down.
    reportError("database", error, { where: "idle client" });
  });

  globalForPool.__hirelensPool = created;
  return created;
}

/** The pool, for the shared rate limiter (src/lib/auth/limiter.ts). */
export function sharedQueryable(): Pick<Pool, "query"> {
  return pool();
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
  linkedin: User["linkedin"];
  cv_library: User["cvLibrary"];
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
    linkedin: row.linkedin ?? null,
    cvLibrary: row.cv_library ?? null,
  };
}

const USER_COLUMNS = `id, email, name, password_hash, provider, created_at, onboarded, plan, profile, cv, linkedin, cv_library`;

/* --------------------------------------------- Integration row shapes --- */

const iso = (value: Date | string | null): string | null =>
  value === null ? null : new Date(value).toISOString();

interface ConnectionRow {
  id: string;
  user_id: string;
  provider: string;
  provider_account_id: string | null;
  scopes: string[];
  access_token_enc: string | null;
  refresh_token_enc: string | null;
  expires_at: Date | null;
  status: string;
  sync_cursor: string | null;
  last_sync_at: Date | null;
  connected_at: Date;
  data: Record<string, unknown>;
}

function toConnection(row: ConnectionRow): ConnectionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    provider: row.provider as ConnectionProvider,
    providerAccountId: row.provider_account_id,
    scopes: row.scopes ?? [],
    accessTokenEnc: row.access_token_enc,
    refreshTokenEnc: row.refresh_token_enc,
    expiresAt: iso(row.expires_at),
    status: row.status as Connection["status"],
    syncCursor: row.sync_cursor,
    lastSyncAt: iso(row.last_sync_at),
    connectedAt: new Date(row.connected_at).toISOString(),
    data: row.data ?? {},
  };
}

const CONNECTION_COLUMNS = `id, user_id, provider, provider_account_id, scopes,
  access_token_enc, refresh_token_enc, expires_at, status, sync_cursor,
  last_sync_at, connected_at, data`;

interface DeviceRow {
  id: string;
  user_id: string;
  label: string;
  token_hash: string | null;
  exchange_code_hash: string | null;
  exchange_expires_at: Date | null;
  created_at: Date;
  last_used_at: Date | null;
  revoked_at: Date | null;
}

function toDevice(row: DeviceRow): DeviceTokenRecord {
  return {
    id: row.id,
    userId: row.user_id,
    label: row.label,
    tokenHash: row.token_hash,
    exchangeCodeHash: row.exchange_code_hash,
    exchangeExpiresAt: iso(row.exchange_expires_at),
    createdAt: new Date(row.created_at).toISOString(),
    lastUsedAt: iso(row.last_used_at),
    revokedAt: iso(row.revoked_at),
  };
}

const DEVICE_COLUMNS = `id, user_id, label, token_hash, exchange_code_hash,
  exchange_expires_at, created_at, last_used_at, revoked_at`;

interface LeadRow {
  id: string;
  user_id: string;
  origin: string;
  source: string | null;
  external_id: string | null;
  url: string | null;
  company: string | null;
  role: string | null;
  location: string | null;
  posted_at: Date | null;
  captured_at: Date;
  status: string;
  analysis_id: string | null;
  content_hash: string | null;
  data: JobLead["data"];
}

function toLead(row: LeadRow): JobLead {
  return {
    id: row.id,
    userId: row.user_id,
    origin: row.origin as JobLead["origin"],
    source: row.source,
    externalId: row.external_id,
    url: row.url,
    company: row.company,
    role: row.role,
    location: row.location,
    postedAt: iso(row.posted_at),
    capturedAt: new Date(row.captured_at).toISOString(),
    status: row.status as LeadStatus,
    analysisId: row.analysis_id,
    contentHash: row.content_hash,
    data: row.data,
  };
}

const LEAD_COLUMNS = `id, user_id, origin, source, external_id, url, company,
  role, location, posted_at, captured_at, status, analysis_id, content_hash, data`;

interface JobRow {
  id: string;
  kind: string;
  user_id: string | null;
  run_after: Date;
  attempts: number;
  status: string;
  locked_at: Date | null;
  last_error: string | null;
  payload: Record<string, unknown>;
  created_at: Date;
}

function toJob(row: JobRow): QueuedJob {
  return {
    id: row.id,
    kind: row.kind,
    userId: row.user_id,
    runAfter: new Date(row.run_after).toISOString(),
    attempts: row.attempts,
    status: row.status as QueuedJob["status"],
    lockedAt: iso(row.locked_at),
    lastError: row.last_error,
    payload: row.payload ?? {},
    createdAt: new Date(row.created_at).toISOString(),
  };
}

const JOB_COLUMNS = `id, kind, user_id, run_after, attempts, status, locked_at,
  last_error, payload, created_at`;

interface CalendarRow {
  id: string;
  user_id: string;
  connection_id: string;
  provider_event_id: string;
  starts_at: Date;
  ends_at: Date | null;
  summary: string | null;
  conferencing_url: string | null;
  application_id: string | null;
  match_state: string;
  match_confidence: number | null;
  updated_at: Date;
  data: CalendarEvent["data"];
}

function toCalendarEvent(row: CalendarRow): CalendarEvent {
  return {
    id: row.id,
    userId: row.user_id,
    connectionId: row.connection_id,
    providerEventId: row.provider_event_id,
    startsAt: new Date(row.starts_at).toISOString(),
    endsAt: iso(row.ends_at),
    summary: row.summary,
    conferencingUrl: row.conferencing_url,
    applicationId: row.application_id,
    matchState: row.match_state as CalendarEvent["matchState"],
    matchConfidence: row.match_confidence,
    updatedAt: new Date(row.updated_at).toISOString(),
    data: row.data ?? { domains: [], location: null, reasons: [] },
  };
}

const CALENDAR_COLUMNS = `id, user_id, connection_id, provider_event_id, starts_at,
  ends_at, summary, conferencing_url, application_id, match_state,
  match_confidence, updated_at, data`;

interface SearchRow {
  id: string;
  user_id: string;
  label: string;
  query: JobSearch["query"];
  cadence: string;
  next_run_at: Date | null;
  last_run_at: Date | null;
  last_result: JobSearch["lastResult"];
  created_at: Date;
}

function toSearch(row: SearchRow): JobSearch {
  return {
    id: row.id,
    userId: row.user_id,
    label: row.label,
    query: row.query,
    cadence: row.cadence as JobSearch["cadence"],
    lastRunAt: iso(row.last_run_at),
    lastResult: row.last_result ?? null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

const SEARCH_COLUMNS = `id, user_id, label, query, cadence, next_run_at,
  last_run_at, last_result, created_at`;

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
      `insert into users (id, email, name, password_hash, provider, created_at, onboarded, plan, profile, cv, linkedin, cv_library)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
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
        user.linkedin ?? null,
        user.cvLibrary ?? null,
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
    if ("linkedin" in patch) columns.linkedin = patch.linkedin ?? null;
    if ("cvLibrary" in patch) columns.cv_library = patch.cvLibrary ?? null;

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
      /*
       * Every one of these would be removed by the cascade on `users` anyway.
       * They are listed because the order is the documentation: a reader
       * checking "does deleting an account really remove the Google tokens"
       * should find the answer here rather than have to infer it from a
       * foreign key three files away.
       */
      await client.query("delete from jobs where user_id = $1", [userId]);
      await client.query("delete from job_leads where user_id = $1", [userId]);
      await client.query("delete from device_tokens where user_id = $1", [userId]);
      await client.query("delete from calendar_events where user_id = $1", [userId]);
      await client.query("delete from job_searches where user_id = $1", [userId]);
      await client.query("delete from connections where user_id = $1", [userId]);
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

  /* -------------------------------------------------- Connections --- */

  async findConnection(userId, provider) {
    const rows = await query<ConnectionRow>(
      `select ${CONNECTION_COLUMNS} from connections
        where user_id = $1 and provider = $2 limit 1`,
      [userId, provider],
    );
    return rows[0] ? toConnection(rows[0]) : null;
  },

  async listConnections(userId) {
    const rows = await query<ConnectionRow>(
      `select ${CONNECTION_COLUMNS} from connections
        where user_id = $1 order by connected_at asc`,
      [userId],
    );
    return rows.map(toConnection);
  },

  /*
   * Upsert on (user_id, provider).
   *
   * Reconnecting must not create a second row, and it must not lose the sync
   * cursor when the new grant covers the same account — so the cursor is only
   * cleared by the caller, never here.
   */
  async upsertConnection(record) {
    const rows = await query<ConnectionRow>(
      `insert into connections (
         id, user_id, provider, provider_account_id, scopes, access_token_enc,
         refresh_token_enc, expires_at, status, sync_cursor, last_sync_at,
         connected_at, data
       ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       on conflict (user_id, provider) do update set
         provider_account_id = excluded.provider_account_id,
         scopes              = excluded.scopes,
         access_token_enc    = excluded.access_token_enc,
         refresh_token_enc   = coalesce(excluded.refresh_token_enc, connections.refresh_token_enc),
         expires_at          = excluded.expires_at,
         status              = excluded.status,
         sync_cursor         = excluded.sync_cursor,
         last_sync_at        = excluded.last_sync_at,
         data                = excluded.data
       returning ${CONNECTION_COLUMNS}`,
      [
        record.id,
        record.userId,
        record.provider,
        record.providerAccountId,
        record.scopes,
        record.accessTokenEnc,
        record.refreshTokenEnc,
        record.expiresAt,
        record.status,
        record.syncCursor,
        record.lastSyncAt,
        record.connectedAt,
        record.data,
      ],
    );
    return toConnection(rows[0]);
  },

  async dueConnections(provider, before, limit) {
    const rows = await query<ConnectionRow>(
      `select ${CONNECTION_COLUMNS} from connections
        where provider = $1
          and status = 'active'
          and (last_sync_at is null or last_sync_at < $2)
        order by last_sync_at asc nulls first
        limit $3`,
      [provider, before, limit],
    );
    return rows.map(toConnection);
  },

  async deleteConnection(userId, provider) {
    const rows = await query<{ id: string }>(
      `delete from connections where user_id = $1 and provider = $2 returning id`,
      [userId, provider],
    );
    return rows.length > 0;
  },

  /* ------------------------------------------------------ Devices --- */

  async insertDeviceToken(record) {
    const rows = await query<DeviceRow>(
      `insert into device_tokens (
         id, user_id, label, token_hash, exchange_code_hash, exchange_expires_at,
         created_at, last_used_at, revoked_at
       ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       returning ${DEVICE_COLUMNS}`,
      [
        record.id,
        record.userId,
        record.label,
        record.tokenHash,
        record.exchangeCodeHash,
        record.exchangeExpiresAt,
        record.createdAt,
        record.lastUsedAt,
        record.revokedAt,
      ],
    );
    return toDevice(rows[0]);
  },

  async findDeviceTokenByTokenHash(hash) {
    const rows = await query<DeviceRow>(
      `select ${DEVICE_COLUMNS} from device_tokens where token_hash = $1 limit 1`,
      [hash],
    );
    return rows[0] ? toDevice(rows[0]) : null;
  },

  async findDeviceTokenByExchangeHash(hash) {
    const rows = await query<DeviceRow>(
      `select ${DEVICE_COLUMNS} from device_tokens where exchange_code_hash = $1 limit 1`,
      [hash],
    );
    return rows[0] ? toDevice(rows[0]) : null;
  },

  async listDeviceTokens(userId) {
    const rows = await query<DeviceRow>(
      `select ${DEVICE_COLUMNS} from device_tokens
        where user_id = $1 order by created_at desc`,
      [userId],
    );
    return rows.map(toDevice);
  },

  async updateDeviceToken(id, patch) {
    const current = await query<DeviceRow>(
      `select ${DEVICE_COLUMNS} from device_tokens where id = $1 limit 1`,
      [id],
    );
    if (!current[0]) return null;
    const merged = { ...toDevice(current[0]), ...patch };
    const rows = await query<DeviceRow>(
      `update device_tokens set
         label = $2, token_hash = $3, exchange_code_hash = $4,
         exchange_expires_at = $5, last_used_at = $6, revoked_at = $7
       where id = $1
       returning ${DEVICE_COLUMNS}`,
      [
        id,
        merged.label,
        merged.tokenHash,
        merged.exchangeCodeHash,
        merged.exchangeExpiresAt,
        merged.lastUsedAt,
        merged.revokedAt,
      ],
    );
    return rows[0] ? toDevice(rows[0]) : null;
  },

  /* -------------------------------------------------------- Leads --- */

  async insertLead(lead) {
    const rows = await query<LeadRow>(
      `insert into job_leads (
         id, user_id, origin, source, external_id, url, company, role, location,
         posted_at, captured_at, status, analysis_id, content_hash, data
       ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       returning ${LEAD_COLUMNS}`,
      [
        lead.id,
        lead.userId,
        lead.origin,
        lead.source,
        lead.externalId,
        lead.url,
        lead.company,
        lead.role,
        lead.location,
        lead.postedAt,
        lead.capturedAt,
        lead.status,
        lead.analysisId,
        lead.contentHash,
        lead.data,
      ],
    );
    return toLead(rows[0]);
  },

  async findLead(id, userId) {
    const rows = await query<LeadRow>(
      `select ${LEAD_COLUMNS} from job_leads where id = $1 and user_id = $2 limit 1`,
      [id, userId],
    );
    return rows[0] ? toLead(rows[0]) : null;
  },

  async findLeadByExternalId(userId, source, externalId) {
    const rows = await query<LeadRow>(
      `select ${LEAD_COLUMNS} from job_leads
        where user_id = $1 and source = $2 and external_id = $3 limit 1`,
      [userId, source, externalId],
    );
    return rows[0] ? toLead(rows[0]) : null;
  },

  async findLeadByContentHash(userId, contentHash) {
    const rows = await query<LeadRow>(
      `select ${LEAD_COLUMNS} from job_leads
        where user_id = $1 and content_hash = $2 limit 1`,
      [userId, contentHash],
    );
    return rows[0] ? toLead(rows[0]) : null;
  },

  async listLeads(userId, statuses) {
    const rows = await query<LeadRow>(
      `select ${LEAD_COLUMNS} from job_leads
        where user_id = $1 and status = any($2)
        order by captured_at desc`,
      [userId, statuses],
    );
    return rows.map(toLead);
  },

  async updateLead(id, userId, patch) {
    const current = await query<LeadRow>(
      `select ${LEAD_COLUMNS} from job_leads where id = $1 and user_id = $2 limit 1`,
      [id, userId],
    );
    if (!current[0]) return null;
    const merged = { ...toLead(current[0]), ...patch };
    const rows = await query<LeadRow>(
      `update job_leads set
         status = $3, analysis_id = $4, company = $5, role = $6, location = $7, data = $8
       where id = $1 and user_id = $2
       returning ${LEAD_COLUMNS}`,
      [
        id,
        userId,
        merged.status,
        merged.analysisId,
        merged.company,
        merged.role,
        merged.location,
        merged.data,
      ],
    );
    return rows[0] ? toLead(rows[0]) : null;
  },

  async deleteLead(id, userId) {
    const rows = await query<{ id: string }>(
      `delete from job_leads where id = $1 and user_id = $2 returning id`,
      [id, userId],
    );
    return rows.length > 0;
  },

  /* -------------------------------------------------------- Queue --- */

  async enqueueJob(job) {
    const rows = await query<JobRow>(
      `insert into jobs (
         id, kind, user_id, run_after, attempts, status, locked_at, last_error,
         payload, created_at
       ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       returning ${JOB_COLUMNS}`,
      [
        job.id,
        job.kind,
        job.userId,
        job.runAfter,
        job.attempts,
        job.status,
        job.lockedAt,
        job.lastError,
        job.payload,
        job.createdAt,
      ],
    );
    return toJob(rows[0]);
  },

  /*
   * Claim in one statement.
   *
   * `skip locked` is what lets several workers drain the same queue without
   * blocking on each other or handing the same job out twice. The `or` arm
   * reclaims rows whose worker died holding the lock — without it the queue
   * stops permanently at the first crashed job, which is the failure mode that
   * makes home-grown queues untrustworthy.
   */
  async claimJobs(limit, staleLockMs) {
    const rows = await query<JobRow>(
      `update jobs set status = 'running', locked_at = now(), attempts = attempts + 1
        where id in (
          select id from jobs
           where run_after <= now()
             and (
               status = 'pending'
               or (status = 'running' and locked_at < now() - ($2::bigint * interval '1 millisecond'))
             )
           order by run_after asc
           limit $1
           for update skip locked
        )
        returning ${JOB_COLUMNS}`,
      [limit, staleLockMs],
    );
    return rows.map(toJob);
  },

  async completeJob(id, status, error) {
    await query(
      `update jobs set status = $2, last_error = $3, locked_at = null where id = $1`,
      [id, status, error],
    );
  },

  async releaseJob(id, runAfter, error) {
    await query(
      `update jobs set status = 'pending', run_after = $2, last_error = $3, locked_at = null
        where id = $1`,
      [id, runAfter, error],
    );
  },

  /* ----------------------------------------------------- Calendar --- */

  /*
   * Upsert on (connection, provider event id).
   *
   * A re-sync sees the same events again, and an edited event comes back with
   * new times. The match a person confirmed must survive both — so the update
   * deliberately leaves `application_id` and `match_state` alone. Their
   * decision is theirs; only the facts from Google are refreshed.
   */
  async upsertCalendarEvent(event) {
    const rows = await query<CalendarRow>(
      `insert into calendar_events (
         id, user_id, connection_id, provider_event_id, starts_at, ends_at,
         summary, conferencing_url, application_id, match_state,
         match_confidence, updated_at, data
       ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       on conflict (connection_id, provider_event_id) do update set
         starts_at        = excluded.starts_at,
         ends_at          = excluded.ends_at,
         summary          = excluded.summary,
         conferencing_url = excluded.conferencing_url,
         match_confidence = excluded.match_confidence,
         updated_at       = excluded.updated_at,
         data             = excluded.data
       returning ${CALENDAR_COLUMNS}`,
      [
        event.id,
        event.userId,
        event.connectionId,
        event.providerEventId,
        event.startsAt,
        event.endsAt,
        event.summary,
        event.conferencingUrl,
        event.applicationId,
        event.matchState,
        event.matchConfidence,
        event.updatedAt,
        event.data,
      ],
    );
    return toCalendarEvent(rows[0]);
  },

  async listCalendarEvents(userId, from) {
    const rows = await query<CalendarRow>(
      `select ${CALENDAR_COLUMNS} from calendar_events
        where user_id = $1 and starts_at >= $2
        order by starts_at asc`,
      [userId, from],
    );
    return rows.map(toCalendarEvent);
  },

  async findCalendarEvent(id, userId) {
    const rows = await query<CalendarRow>(
      `select ${CALENDAR_COLUMNS} from calendar_events
        where id = $1 and user_id = $2 limit 1`,
      [id, userId],
    );
    return rows[0] ? toCalendarEvent(rows[0]) : null;
  },

  async updateCalendarEvent(id, userId, patch) {
    const current = await query<CalendarRow>(
      `select ${CALENDAR_COLUMNS} from calendar_events
        where id = $1 and user_id = $2 limit 1`,
      [id, userId],
    );
    if (!current[0]) return null;
    const merged = { ...toCalendarEvent(current[0]), ...patch };
    const rows = await query<CalendarRow>(
      `update calendar_events set
         application_id = $3, match_state = $4, match_confidence = $5, updated_at = $6
       where id = $1 and user_id = $2
       returning ${CALENDAR_COLUMNS}`,
      [
        id,
        userId,
        merged.applicationId,
        merged.matchState,
        merged.matchConfidence,
        new Date().toISOString(),
      ],
    );
    return rows[0] ? toCalendarEvent(rows[0]) : null;
  },

  async deleteCalendarEventByProviderId(connectionId, providerEventId) {
    const rows = await query<{ id: string }>(
      `delete from calendar_events
        where connection_id = $1 and provider_event_id = $2 returning id`,
      [connectionId, providerEventId],
    );
    return rows.length > 0;
  },

  async deleteCalendarEventsForConnection(connectionId) {
    const rows = await query<{ id: string }>(
      `delete from calendar_events where connection_id = $1 returning id`,
      [connectionId],
    );
    return rows.length;
  },

  /* ----------------------------------------------------- Searches --- */

  async listSearches(userId) {
    const rows = await query<SearchRow>(
      `select ${SEARCH_COLUMNS} from job_searches
        where user_id = $1 order by created_at asc`,
      [userId],
    );
    return rows.map(toSearch);
  },

  async findSearch(id, userId) {
    const rows = await query<SearchRow>(
      `select ${SEARCH_COLUMNS} from job_searches where id = $1 and user_id = $2 limit 1`,
      [id, userId],
    );
    return rows[0] ? toSearch(rows[0]) : null;
  },

  /*
   * Conflict on (user_id, lower(label)) is a no-op rather than an error.
   *
   * Adding a company you already watch is a mistake, not a failure — the useful
   * answer is the row that already exists, which is what `store.ts` then reads.
   */
  async insertSearch(search, nextRunAt) {
    const rows = await query<SearchRow>(
      `insert into job_searches (
         id, user_id, label, query, cadence, next_run_at, last_run_at, last_result, created_at
       ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       on conflict do nothing
       returning ${SEARCH_COLUMNS}`,
      [
        search.id,
        search.userId,
        search.label,
        search.query,
        search.cadence,
        nextRunAt,
        search.lastRunAt,
        search.lastResult,
        search.createdAt,
      ],
    );
    if (rows[0]) return toSearch(rows[0]);

    const existing = await query<SearchRow>(
      `select ${SEARCH_COLUMNS} from job_searches
        where user_id = $1 and lower(label) = lower($2) limit 1`,
      [search.userId, search.label],
    );
    return existing[0] ? toSearch(existing[0]) : toSearch({
      id: search.id,
      user_id: search.userId,
      label: search.label,
      query: search.query,
      cadence: search.cadence,
      next_run_at: null,
      last_run_at: null,
      last_result: null,
      created_at: new Date(search.createdAt),
    });
  },

  async updateSearch(id, userId, patch, nextRunAt) {
    const current = await query<SearchRow>(
      `select ${SEARCH_COLUMNS} from job_searches where id = $1 and user_id = $2 limit 1`,
      [id, userId],
    );
    if (!current[0]) return null;
    const merged = { ...toSearch(current[0]), ...patch };
    const rows = await query<SearchRow>(
      `update job_searches set
         label = $3, query = $4, cadence = $5, last_run_at = $6, last_result = $7,
         next_run_at = case when $8::boolean then $9 else next_run_at end
       where id = $1 and user_id = $2
       returning ${SEARCH_COLUMNS}`,
      [
        id,
        userId,
        merged.label,
        merged.query,
        merged.cadence,
        merged.lastRunAt,
        merged.lastResult,
        nextRunAt !== undefined,
        nextRunAt ?? null,
      ],
    );
    return rows[0] ? toSearch(rows[0]) : null;
  },

  async deleteSearch(id, userId) {
    const rows = await query<{ id: string }>(
      `delete from job_searches where id = $1 and user_id = $2 returning id`,
      [id, userId],
    );
    return rows.length > 0;
  },

  async dueSearches(limit) {
    const rows = await query<SearchRow>(
      `select ${SEARCH_COLUMNS} from job_searches
        where next_run_at is not null and next_run_at <= now()
        order by next_run_at asc
        limit $1`,
      [limit],
    );
    return rows.map(toSearch);
  },
};

/**
 * Used by the health check.
 *
 * Touches the users table rather than running `select 1`: a reachable
 * database with no schema applied answered "ok" and then failed on the first
 * sign-up. Throws `SchemaMissingError` when the tables are not there, so the
 * health check can say "run npm run db:migrate" instead of "unreachable".
 */
export class SchemaMissingError extends Error {
  constructor() {
    super("The database is reachable but the schema has not been applied. Run: npm run db:migrate");
    this.name = "SchemaMissingError";
  }
}

export async function pingDatabase(): Promise<void> {
  try {
    await query("select 1 from users limit 0");
  } catch (error) {
    // 42P01: undefined_table.
    if ((error as { code?: string })?.code === "42P01") throw new SchemaMissingError();
    throw error;
  }
}

/** Tables schema.sql declares that this database does not have. */
export async function missingTables(): Promise<string[]> {
  const rows = await query<{ name: string }>(
    `select table_name as name from information_schema.tables
      where table_schema = 'public' and table_name = any($1)`,
    [[...SCHEMA_TABLES]],
  );
  const present = new Set(rows.map((row) => row.name));
  return SCHEMA_TABLES.filter((table) => !present.has(table));
}
