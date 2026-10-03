import "server-only";
import type {
  AnalysisResult,
  Application,
  CalendarEvent,
  Connection,
  ConnectionProvider,
  DeviceToken,
  JobLead,
  JobSearch,
  LeadStatus,
  QueuedJob,
  QueuedJobStatus,
  SimulationSession,
  User,
} from "@/lib/types";

/**
 * The storage contract.
 *
 * `store.ts` always claimed that swapping in a real database meant
 * reimplementing its exported functions and nothing else. This is that claim
 * written down as a type, so the two implementations cannot quietly diverge.
 *
 * Only **primitives** live here — the reads and writes that actually touch
 * storage. Everything derived from them (`countAnalysesThisMonth`,
 * `recurringGaps`, `searchStats`) stays in `store.ts` as ordinary functions
 * over `listAnalyses` and `listApplications`. Those are the interesting
 * calculations in this product, they are identical whatever the backend is, and
 * having one copy is what stops the JSON and Postgres paths disagreeing about
 * what a user's own statistics are.
 */
/**
 * A connection as storage holds it: tokens already encrypted.
 *
 * The backends never see a plaintext credential. `store.ts` encrypts on the way
 * down and decrypts on the way up, for the same reason the derived calculations
 * live there — one implementation, so the two backends cannot disagree about
 * something this consequential.
 */
export interface ConnectionRecord extends Connection {
  accessTokenEnc: string | null;
  refreshTokenEnc: string | null;
}

/** A device as storage holds it: digests, never the token itself. */
export interface DeviceTokenRecord extends DeviceToken {
  tokenHash: string | null;
  exchangeCodeHash: string | null;
}

/**
 * The integration primitives.
 *
 * Split out from `StorageBackend` only for legibility — it is part of the same
 * contract and both backends implement all of it. Keeping the JSON backend at
 * parity is a real cost, and it is paid on purpose: local development that
 * silently returns empty arrays for connections would make every integration
 * bug look like a logic error.
 */
export interface IntegrationsBackend {
  /* Connections */
  findConnection(
    userId: string,
    provider: ConnectionProvider,
  ): Promise<ConnectionRecord | null>;
  listConnections(userId: string): Promise<ConnectionRecord[]>;
  upsertConnection(record: ConnectionRecord): Promise<ConnectionRecord>;
  deleteConnection(userId: string, provider: ConnectionProvider): Promise<boolean>;
  /**
   * Active connections that have not synced since `before`, across every user.
   *
   * The scheduler's entry point, so — like `dueSearches` — it deliberately
   * crosses accounts. A self-rescheduling chain was the alternative and it is
   * strictly worse: one permanently failed sync breaks the chain and that
   * calendar is never read again, silently, until somebody notices.
   */
  dueConnections(
    provider: ConnectionProvider,
    before: string,
    limit: number,
  ): Promise<ConnectionRecord[]>;

  /* Devices */
  insertDeviceToken(record: DeviceTokenRecord): Promise<DeviceTokenRecord>;
  findDeviceTokenByTokenHash(hash: string): Promise<DeviceTokenRecord | null>;
  findDeviceTokenByExchangeHash(hash: string): Promise<DeviceTokenRecord | null>;
  listDeviceTokens(userId: string): Promise<DeviceTokenRecord[]>;
  updateDeviceToken(
    id: string,
    patch: Partial<Omit<DeviceTokenRecord, "id" | "userId">>,
  ): Promise<DeviceTokenRecord | null>;

  /* Leads */
  insertLead(lead: JobLead): Promise<JobLead>;
  findLead(id: string, userId: string): Promise<JobLead | null>;
  findLeadByExternalId(
    userId: string,
    source: string,
    externalId: string,
  ): Promise<JobLead | null>;
  findLeadByContentHash(userId: string, contentHash: string): Promise<JobLead | null>;
  listLeads(userId: string, statuses: LeadStatus[]): Promise<JobLead[]>;
  updateLead(
    id: string,
    userId: string,
    patch: Partial<Omit<JobLead, "id" | "userId">>,
  ): Promise<JobLead | null>;
  deleteLead(id: string, userId: string): Promise<boolean>;

  /* Calendar */
  upsertCalendarEvent(event: CalendarEvent): Promise<CalendarEvent>;
  listCalendarEvents(userId: string, from: string): Promise<CalendarEvent[]>;
  findCalendarEvent(id: string, userId: string): Promise<CalendarEvent | null>;
  updateCalendarEvent(
    id: string,
    userId: string,
    patch: Partial<Omit<CalendarEvent, "id" | "userId">>,
  ): Promise<CalendarEvent | null>;
  deleteCalendarEventByProviderId(
    connectionId: string,
    providerEventId: string,
  ): Promise<boolean>;
  deleteCalendarEventsForConnection(connectionId: string): Promise<number>;

  /* Searches */
  listSearches(userId: string): Promise<JobSearch[]>;
  findSearch(id: string, userId: string): Promise<JobSearch | null>;
  insertSearch(search: JobSearch, nextRunAt: string | null): Promise<JobSearch>;
  updateSearch(
    id: string,
    userId: string,
    patch: Partial<Omit<JobSearch, "id" | "userId">>,
    nextRunAt?: string | null,
  ): Promise<JobSearch | null>;
  deleteSearch(id: string, userId: string): Promise<boolean>;
  /**
   * Searches due to run, across every user.
   *
   * The sweep's entry point, so it is deliberately not scoped to one account —
   * it is the one query in this interface that crosses users, and it exists
   * because a scheduler has no session.
   */
  dueSearches(limit: number): Promise<JobSearch[]>;

  /* Queue */
  enqueueJob(job: QueuedJob): Promise<QueuedJob>;
  /**
   * Take up to `limit` jobs that are due, marking them running.
   *
   * Must be atomic against other workers — in Postgres that is
   * `for update skip locked`. `staleLockMs` reclaims jobs whose worker died
   * mid-run, which is the difference between a queue that drains and one that
   * silently stops at the first crash.
   */
  claimJobs(limit: number, staleLockMs: number): Promise<QueuedJob[]>;
  completeJob(id: string, status: QueuedJobStatus, error: string | null): Promise<void>;
  releaseJob(id: string, runAfter: string, error: string): Promise<void>;
}

export interface StorageBackend extends IntegrationsBackend {
  /** A label for logs and diagnostics: "postgres" or "json-file". */
  readonly name: string;

  /* Users */
  findUserByEmail(email: string): Promise<User | null>;
  findUserById(id: string): Promise<User | null>;
  insertUser(user: User): Promise<User>;
  updateUser(id: string, patch: Partial<Omit<User, "id">>): Promise<User | null>;

  /* Analyses */
  insertAnalysis(analysis: AnalysisResult, schemaVersion: number): Promise<AnalysisResult>;
  findAnalysis(id: string, userId: string): Promise<AnalysisResult | null>;
  listAnalyses(userId: string): Promise<AnalysisResult[]>;

  /* Applications */
  listApplications(userId: string): Promise<Application[]>;
  findApplication(id: string, userId: string): Promise<Application | null>;
  insertApplication(application: Application): Promise<Application>;
  replaceApplication(application: Application): Promise<Application | null>;
  deleteApplication(id: string, userId: string): Promise<boolean>;

  /* Simulations */
  upsertSimulation(session: SimulationSession): Promise<SimulationSession>;
  findSimulation(id: string, userId: string): Promise<SimulationSession | null>;
  listSimulations(userId: string): Promise<SimulationSession[]>;

  /* Account */
  deleteAccount(userId: string): Promise<void>;

  /**
   * Analyses stored below `version`, oldest first, with their owner.
   *
   * The migration path needs to find stale records without loading the whole
   * database — which is exactly what the JSON implementation had to do, and why
   * a schema bump blocked the first request after every deploy.
   */
  findStaleAnalyses(
    version: number,
    limit: number,
  ): Promise<{ analysis: AnalysisResult; userId: string }[]>;

  /** Overwrite a rebuilt analysis and stamp it at the current version. */
  replaceAnalysis(analysis: AnalysisResult, schemaVersion: number): Promise<void>;

  /** True once every stored analysis is at `version`. */
  allAnalysesCurrent(version: number): Promise<boolean>;
}
