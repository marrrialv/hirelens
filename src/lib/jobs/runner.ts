import "server-only";
import { claimJobs, completeJob, releaseJob } from "@/lib/db/store";
import type { QueuedJob } from "@/lib/types";

/**
 * The background runner.
 *
 * ## Why Postgres is the queue
 *
 * Everything this product does today happens inside a request. Syncing a
 * calendar and polling a job board do not: they are slow, they fail in ways
 * worth retrying, and nobody is waiting on the response. That needs somewhere
 * to put work.
 *
 * The obvious answer is Redis or a hosted queue, and it is the wrong one at
 * this size. A table plus `for update skip locked` gives exactly-once-ish
 * delivery, durable retries and visible state, using the database that is
 * already running and already backed up. It costs one table and no new service.
 *
 * The honest limit: throughput is bounded by how often the platform's cron
 * fires and how much a single invocation can do inside its time budget. At one
 * sync per user per day that is not close to binding. If it ever is, the fix is
 * a real queue and `claimJobs` is the only thing that changes.
 *
 * ## Failure handling
 *
 * A handler that throws does not lose the job. It is released back to pending
 * with exponential backoff, up to `MAX_ATTEMPTS`, after which it is parked as
 * `failed` with the error kept on the row. Parked rather than deleted, because
 * a queue that silently discards what it could not do is a queue that lies
 * about being empty.
 *
 * A worker that dies mid-job holds no lock forever either: `claimJobs` reclaims
 * anything whose lock is older than `STALE_LOCK_MS`.
 */

export type JobHandler = (job: QueuedJob) => Promise<void>;

const handlers = new Map<string, JobHandler>();

/**
 * Register a handler for a job kind.
 *
 * Handlers register themselves at module load. An unknown kind is a failure
 * rather than a silent skip — it means a job was enqueued by code that has
 * since been deleted or renamed, and pretending it succeeded would hide that.
 */
export function registerHandler(kind: string, handler: JobHandler): void {
  handlers.set(kind, handler);
}

export function registeredKinds(): string[] {
  return [...handlers.keys()].sort();
}

/** Attempts before a job is parked. */
const MAX_ATTEMPTS = 5;

/** A lock older than this is assumed to belong to a worker that died. */
const STALE_LOCK_MS = 5 * 60 * 1000;

/** Backoff: 1m, 4m, 9m, 16m — quadratic, capped by MAX_ATTEMPTS anyway. */
function backoffMs(attempts: number): number {
  return Math.min(60_000 * attempts * attempts, 60 * 60 * 1000);
}

export interface DrainReport {
  claimed: number;
  succeeded: number;
  failed: number;
  parked: number;
  /** Kinds seen this run, for the cron response — never job payloads. */
  kinds: string[];
}

/**
 * Run one batch.
 *
 * Sequential rather than concurrent, deliberately. These handlers call rate-
 * limited third-party APIs, and a burst of parallel requests against Google on
 * behalf of many users is the fastest way to earn a 429 for all of them. Ten
 * jobs a minute is plenty and stays polite.
 */
export async function drain(limit = 10): Promise<DrainReport> {
  const jobs = await claimJobs(limit, STALE_LOCK_MS);
  const report: DrainReport = {
    claimed: jobs.length,
    succeeded: 0,
    failed: 0,
    parked: 0,
    kinds: [],
  };

  const seen = new Set<string>();

  for (const job of jobs) {
    seen.add(job.kind);
    const handler = handlers.get(job.kind);

    if (!handler) {
      report.parked += 1;
      await completeJob(job.id, "failed", `No handler registered for "${job.kind}".`);
      continue;
    }

    try {
      await handler(job);
      report.succeeded += 1;
      await completeJob(job.id, "done", null);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      if (job.attempts >= MAX_ATTEMPTS) {
        report.parked += 1;
        await completeJob(job.id, "failed", message.slice(0, 500));
      } else {
        report.failed += 1;
        await releaseJob(
          job.id,
          new Date(Date.now() + backoffMs(job.attempts)),
          message.slice(0, 500),
        );
      }
    }
  }

  report.kinds = [...seen].sort();
  return report;
}
