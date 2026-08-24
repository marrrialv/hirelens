import "server-only";
import type {
  AnalysisResult,
  Application,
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
export interface StorageBackend {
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
