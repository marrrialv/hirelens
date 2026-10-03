import "server-only";
import { headers } from "next/headers";

/**
 * Server-side rate limiting.
 *
 * ## What this protects
 *
 * Two different things, for two different reasons.
 *
 * **Authentication** was completely unmetered. `verifyPassword` is constant
 * time and does equal work for a missing user, which defeats timing attacks and
 * user enumeration — and does nothing whatever against volume. A password could
 * be attacked at whatever rate the network allowed.
 *
 * **The expensive endpoints** — analysis, CV parsing, interview scoring — each
 * reach a paid API and, in the case of analysis, fetch an arbitrary external
 * URL. The free plan caps analyses per *month*, which is a billing control, not
 * an abuse control: a Pro account could run them in a loop.
 *
 * ## The honest limitation
 *
 * This counts in the process's own memory. On a single instance it is exact. On
 * a platform that scales by process, each instance keeps its own count, so the
 * effective limit is the configured one multiplied by the number of live
 * instances.
 *
 * That is a real weakness and it is written here rather than hidden: it raises
 * the cost of an attack by orders of magnitude without eliminating it. The fix
 * is a shared counter — Redis, or a table in the Postgres we already run — and
 * `consume` is the only function that changes when that happens.
 *
 * A fixed window rather than a sliding one, deliberately: it is exactly
 * predictable, which matters more here than smoothing the boundary.
 */

export interface RateLimitResult {
  ok: boolean;
  /** Attempts left in the current window. */
  remaining: number;
  /** Seconds until the window resets. */
  retryAfter: number;
}

interface Window {
  count: number;
  resetAt: number;
}

/**
 * Cached on `globalThis` so Next's dev server does not hand every hot reload a
 * fresh, empty limiter — which would make the limit untestable locally and,
 * worse, look like it was working.
 */
const globalForLimiter = globalThis as unknown as {
  __hirelensRateLimit?: Map<string, Window>;
};
const windows: Map<string, Window> =
  globalForLimiter.__hirelensRateLimit ?? (globalForLimiter.__hirelensRateLimit = new Map());

/** Bounded so a flood of unique keys cannot grow the map without limit. */
const MAX_KEYS = 20_000;

function sweep(now: number) {
  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key);
  }
}

export interface Limit {
  /** Attempts permitted per window. */
  max: number;
  /** Window length in seconds. */
  windowSeconds: number;
}

/**
 * The limits, in one place so they can be read as a policy rather than found
 * scattered across route handlers.
 *
 * Sign-in is the tightest: ten attempts per fifteen minutes is generous for a
 * person who has forgotten which password they used, and ruinous for a script.
 */
export const LIMITS = {
  signIn: { max: 10, windowSeconds: 15 * 60 },
  signUp: { max: 5, windowSeconds: 60 * 60 },
  passwordResetRequest: { max: 5, windowSeconds: 60 * 60 },
  passwordResetSubmit: { max: 10, windowSeconds: 60 * 60 },
  analyze: { max: 20, windowSeconds: 60 * 60 },
  cvUpload: { max: 20, windowSeconds: 60 * 60 },
  interviewAnswer: { max: 120, windowSeconds: 60 * 60 },
  /*
   * Capture is cheap — a database write, no model call — so it is generous
   * compared with `analyze`. It is metered at all because it accepts up to a
   * few hundred kilobytes of text per request, and because a runaway extension
   * looping over tabs should hit a wall rather than fill someone's inbox.
   */
  extensionCapture: { max: 120, windowSeconds: 60 * 60 },
  /*
   * The code exchange is keyed by caller address, not by user: at the moment it
   * runs there is no session, only a one-time code. Ten attempts an hour is far
   * more than a real extension needs and far less than a useful guessing rate
   * against a 256-bit code.
   */
  extensionExchange: { max: 10, windowSeconds: 60 * 60 },
  /* Browser error reports. A page can send at most five; this is the ceiling
     across pages for one address, so a broken tab cannot fill the log. */
  clientError: { max: 30, windowSeconds: 60 * 60 },
} as const satisfies Record<string, Limit>;

export type LimitName = keyof typeof LIMITS;

/**
 * Record an attempt against a bucket.
 *
 * `identifier` is whatever the bucket is keyed by — an IP for anonymous
 * endpoints, a user id for authenticated ones, an email address where the thing
 * being protected belongs to an account rather than a client.
 */
export function consume(name: LimitName, identifier: string): RateLimitResult {
  const limit: Limit = LIMITS[name];
  const now = Date.now();
  const key = `${name}:${identifier}`;

  if (windows.size > MAX_KEYS) sweep(now);

  const existing = windows.get(key);
  if (!existing || existing.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + limit.windowSeconds * 1000 });
    return { ok: true, remaining: limit.max - 1, retryAfter: limit.windowSeconds };
  }

  existing.count += 1;
  const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));

  if (existing.count > limit.max) {
    return { ok: false, remaining: 0, retryAfter };
  }
  return { ok: true, remaining: limit.max - existing.count, retryAfter };
}

/** Read a bucket without recording an attempt. */
export function peek(name: LimitName, identifier: string): RateLimitResult {
  const limit: Limit = LIMITS[name];
  const now = Date.now();
  const existing = windows.get(`${name}:${identifier}`);
  if (!existing || existing.resetAt <= now) {
    return { ok: true, remaining: limit.max, retryAfter: 0 };
  }
  return {
    ok: existing.count <= limit.max,
    remaining: Math.max(0, limit.max - existing.count),
    retryAfter: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

/** Clear a bucket — used after a successful sign-in, and by the tests. */
export function reset(name: LimitName, identifier: string): void {
  windows.delete(`${name}:${identifier}`);
}

/**
 * The caller's address.
 *
 * `x-forwarded-for` is client-controlled in general, but behind Vercel and
 * every comparable platform the leftmost entry is set by the proxy and cannot
 * be spoofed past it. Falling back to a constant means that if no address is
 * available the limit applies globally rather than not at all — the safe
 * direction to fail.
 */
export async function callerAddress(): Promise<string> {
  const store = await headers();
  const forwarded = store.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return store.get("x-real-ip")?.trim() || "unknown";
}

/** A human sentence for a refusal, so every surface says the same thing. */
export function retryMessage(retryAfter: number): string {
  if (retryAfter <= 90) return `Try again in ${Math.max(1, Math.round(retryAfter))} seconds.`;
  const minutes = Math.ceil(retryAfter / 60);
  return `Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
