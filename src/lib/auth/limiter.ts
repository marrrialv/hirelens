import { createHmac } from "node:crypto";

/**
 * The counting behind rate limits, with no framework in it — so the tests can
 * run it against a real Postgres (PGlite) and against a database that fails.
 * `rate-limit.ts` wires it to the app.
 *
 * ## Shared, then local
 *
 * With Postgres configured, every server instance counts in one table, so a
 * limit means the same thing however many instances are running. The count
 * is one atomic statement — insert, or bump the existing row — so concurrent
 * requests cannot lose an increment, and the database's clock decides when a
 * window ends, so instances with drifting clocks agree.
 *
 * When the database fails (unreachable, slow, or the table not yet created),
 * the attempt is counted in this process's memory instead. That is the old
 * per-instance limiter: weaker, but never nothing. The alternatives were worse
 * — failing closed would lock every legitimate user out during an outage, and
 * failing open would leave the expensive endpoints unmetered exactly when
 * something is already wrong. After a failure the database is left alone for a
 * cooldown, so an outage does not add a timeout to every request, and the
 * failure is reported once per cooldown rather than once per request.
 *
 * ## What is stored
 *
 * A keyed hash of the identifier, never the identifier: the table would
 * otherwise be a list of email addresses and IP addresses with timestamps.
 *
 * A fixed window, not a sliding one: exactly predictable, which matters more
 * here than smoothing the boundary.
 */

export interface Limit {
  /** Attempts permitted per window. */
  max: number;
  /** Window length in seconds. */
  windowSeconds: number;
}

export interface RateLimitResult {
  ok: boolean;
  /** Attempts left in the current window. */
  remaining: number;
  /** Seconds until the window resets. */
  retryAfter: number;
}

/** The one thing needed from a database: `pg`'s Pool and PGlite both fit. */
export interface Queryable {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
}

/* ------------------------------------------------------------- memory --- */

interface Window {
  count: number;
  resetAt: number;
}

export interface MemoryCounter {
  hit(key: string, limit: Limit, now: number): RateLimitResult;
  read(key: string, limit: Limit, now: number): RateLimitResult;
  clear(key: string): void;
}

export function memoryCounter(windows: Map<string, Window> = new Map(), maxKeys = 20_000): MemoryCounter {
  return {
    hit(key, limit, now) {
      // Bounded so a flood of unique keys cannot grow the map without limit.
      if (windows.size > maxKeys) {
        for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k);
      }
      const existing = windows.get(key);
      if (!existing || existing.resetAt <= now) {
        windows.set(key, { count: 1, resetAt: now + limit.windowSeconds * 1000 });
        return { ok: true, remaining: limit.max - 1, retryAfter: limit.windowSeconds };
      }
      existing.count += 1;
      return verdict(limit, existing.count, Math.max(1, Math.ceil((existing.resetAt - now) / 1000)));
    },
    read(key, limit, now) {
      const existing = windows.get(key);
      if (!existing || existing.resetAt <= now) return { ok: true, remaining: limit.max, retryAfter: 0 };
      return {
        ok: existing.count <= limit.max,
        remaining: Math.max(0, limit.max - existing.count),
        retryAfter: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      };
    },
    clear(key) {
      windows.delete(key);
    },
  };
}

function verdict(limit: Limit, count: number, retryAfter: number): RateLimitResult {
  if (count > limit.max) return { ok: false, remaining: 0, retryAfter };
  return { ok: true, remaining: limit.max - count, retryAfter };
}

/* ----------------------------------------------------------- postgres --- */

/** Also in schema.sql — the tests create the table from here. */
export const RATE_LIMIT_TABLE = `
create table if not exists rate_limits (
  key      text        primary key,
  count    integer     not null,
  reset_at timestamptz not null
);
create index if not exists rate_limits_reset_idx on rate_limits (reset_at);
`;

const HIT = `
insert into rate_limits as r (key, count, reset_at)
values ($1, 1, now() + make_interval(secs => $2::int))
on conflict (key) do update set
  count    = case when r.reset_at <= now() then 1 else r.count + 1 end,
  reset_at = case when r.reset_at <= now() then now() + make_interval(secs => $2::int) else r.reset_at end
returning count, greatest(1, ceil(extract(epoch from (reset_at - now()))))::int as seconds_left`;

const READ = `
select count, greatest(1, ceil(extract(epoch from (reset_at - now()))))::int as seconds_left
from rate_limits where key = $1 and reset_at > now()`;

interface CountRow {
  count: number;
  seconds_left: number;
}

/* ------------------------------------------------------------ limiter --- */

export type LimiterMode = "shared" | "local" | "degraded";

export interface LimiterOptions {
  /** The shared store; null counts in memory only (the local JSON backend). */
  db: (() => Queryable) | null;
  /** Keys the identifier hash. Rotating it starts every window afresh. */
  secret: string;
  /** Longest a request waits on the database before counting locally. */
  timeoutMs?: number;
  /** How long to leave a failing database alone. */
  cooldownMs?: number;
  /** Told once per cooldown, not once per request. */
  onError?: (error: unknown) => void;
  memory?: MemoryCounter;
  now?: () => number;
}

export interface Limiter {
  consume(name: string, limit: Limit, identifier: string): Promise<RateLimitResult>;
  peek(name: string, limit: Limit, identifier: string): Promise<RateLimitResult>;
  reset(name: string, identifier: string): Promise<void>;
  /** Delete windows that ended over an hour ago. Returns rows removed. */
  sweep(): Promise<number>;
  mode(): LimiterMode;
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`rate limit store did not answer within ${ms}ms`)), ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

export function createLimiter(options: LimiterOptions): Limiter {
  const timeoutMs = options.timeoutMs ?? 1500;
  const cooldownMs = options.cooldownMs ?? 30_000;
  const now = options.now ?? Date.now;
  const memory = options.memory ?? memoryCounter();
  let downUntil = 0;

  const keyOf = (name: string, identifier: string) =>
    `${name}:${createHmac("sha256", options.secret).update(identifier).digest("base64url").slice(0, 32)}`;

  const usable = () => options.db !== null && now() >= downUntil;

  /** Run against the database, or return null after recording the failure. */
  async function shared<T>(run: (db: Queryable) => Promise<T>): Promise<T | null> {
    if (!options.db || !usable()) return null;
    try {
      return await withTimeout(run(options.db()), timeoutMs);
    } catch (error) {
      // A missing table (42P01) is a deploy waiting for `npm run db:migrate`,
      // not an outage: check far less often, and say what fixes it.
      const unmigrated = (error as { code?: string } | null)?.code === "42P01";
      downUntil = now() + (unmigrated ? Math.max(cooldownMs, 10 * 60_000) : cooldownMs);
      options.onError?.(
        unmigrated ? Object.assign(new Error("rate_limits table missing — run: npm run db:migrate"), { code: "42P01" }) : error,
      );
      return null;
    }
  }

  return {
    async consume(name, limit, identifier) {
      const key = keyOf(name, identifier);
      const row = await shared(async (db) => (await db.query(HIT, [key, limit.windowSeconds])).rows[0] as CountRow);
      if (row) return verdict(limit, Number(row.count), Number(row.seconds_left));
      return memory.hit(key, limit, now());
    },

    async peek(name, limit, identifier) {
      const key = keyOf(name, identifier);
      const rows = await shared(async (db) => (await db.query(READ, [key])).rows as CountRow[]);
      if (!rows) return memory.read(key, limit, now());
      if (!rows.length) return { ok: true, remaining: limit.max, retryAfter: 0 };
      const count = Number(rows[0].count);
      return { ok: count <= limit.max, remaining: Math.max(0, limit.max - count), retryAfter: Number(rows[0].seconds_left) };
    },

    async reset(name, identifier) {
      const key = keyOf(name, identifier);
      memory.clear(key);
      await shared((db) => db.query("delete from rate_limits where key = $1", [key]));
    },

    async sweep() {
      const rows = await shared(
        async (db) => (await db.query("delete from rate_limits where reset_at < now() - interval '1 hour' returning 1")).rows,
      );
      return rows?.length ?? 0;
    },

    mode() {
      if (!options.db) return "local";
      return usable() ? "shared" : "degraded";
    },
  };
}
