import "server-only";
import { headers } from "next/headers";
import { sharedQueryable } from "@/lib/db/pg-backend";
import { backendName } from "@/lib/db/store";
import { reportError } from "@/lib/observability";
import { createLimiter, memoryCounter, type Limit, type Limiter, type LimiterMode, type RateLimitResult } from "./limiter";

export type { Limit, RateLimitResult } from "./limiter";

/**
 * Server-side rate limiting.
 *
 * ## What this protects
 *
 * **Authentication.** `verifyPassword` is constant time and does equal work
 * for a missing user, which defeats timing attacks and user enumeration — and
 * does nothing whatever against volume.
 *
 * **The expensive endpoints** — analysis (which fetches an arbitrary external
 * URL), CV parsing, interview scoring, polling job boards. The free plan caps
 * analyses per *month*, which is a billing control, not an abuse control.
 *
 * ## Where the count lives
 *
 * In Postgres when Postgres is the backend, so every server instance shares
 * one count; in this process's memory otherwise (the local JSON store, which
 * is one process anyway). If the database fails, attempts are counted in
 * memory until it answers again. `limiter.ts` has the reasons.
 */

/**
 * The limits, in one place so they can be read as a policy.
 *
 * Buckets keyed by caller address are shared by everyone behind that address —
 * an office, a university, a mobile network's NAT — so they are set well above
 * what one person needs and well below what a script needs. The tight limits
 * are on buckets keyed by account.
 */
export const LIMITS = {
  /* Per account: ten tries in fifteen minutes is generous for a person who
     has forgotten which password they used, and ruinous for a script. */
  signIn: { max: 10, windowSeconds: 15 * 60 },
  /* Per address, across accounts: stops one client working through a list of
     accounts, without a shared address locking out the people behind it. */
  signInCaller: { max: 30, windowSeconds: 15 * 60 },
  /* Per address. Every new account carries a free analysis; ten an hour lets
     a class or an office sign up together. */
  signUp: { max: 10, windowSeconds: 60 * 60 },
  passwordResetRequest: { max: 5, windowSeconds: 60 * 60 },
  passwordResetRequestCaller: { max: 20, windowSeconds: 60 * 60 },
  passwordResetSubmit: { max: 10, windowSeconds: 60 * 60 },
  analyze: { max: 20, windowSeconds: 60 * 60 },
  cvUpload: { max: 20, windowSeconds: 60 * 60 },
  /* Saving edited CV text re-parses it — cheap, but not free, and a person
     saves by pressing a button. */
  cvEdit: { max: 60, windowSeconds: 60 * 60 },
  interviewAnswer: { max: 120, windowSeconds: 60 * 60 },
  /* Watching a company, or "check now": each queues a poll of three
     third-party job boards. Its own bucket, so watching companies never uses
     up someone's job checks. */
  discoveryPoll: { max: 30, windowSeconds: 60 * 60 },
  calendarSync: { max: 10, windowSeconds: 60 * 60 },
  /* The command palette searches as you type (140 ms debounce) and each
     search reads every saved analysis. A fast typist sends a few hundred an
     hour; a loop sends thousands. */
  search: { max: 1200, windowSeconds: 60 * 60 },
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

/*
 * Memory windows survive hot reloads on `globalThis`, so the dev server does
 * not hand every reload a fresh, empty limiter — which would make the limit
 * untestable locally and look like it was working.
 */
const globalForLimiter = globalThis as unknown as {
  __hirelensRateLimitMemory?: Map<string, { count: number; resetAt: number }>;
};

let instance: Limiter | null = null;

function limiter(): Limiter {
  if (instance) return instance;
  let postgres = false;
  try {
    postgres = backendName() === "postgres";
  } catch {
    // No backend at all (production without DATABASE_URL): every request is
    // failing anyway; count in memory rather than throw from the limiter.
  }
  instance = createLimiter({
    db: postgres ? sharedQueryable : null,
    // Keys the stored hashes. SESSION_SECRET is required in production; the
    // fallback only ever applies to local development.
    secret: process.env.SESSION_SECRET ?? "hirelens-local-rate-limit",
    onError: (error) => reportError("database", error, { where: "rate limit — counting per instance for 30s" }),
    memory: memoryCounter(
      globalForLimiter.__hirelensRateLimitMemory ?? (globalForLimiter.__hirelensRateLimitMemory = new Map()),
    ),
  });
  return instance;
}

/**
 * Record an attempt against a bucket.
 *
 * `identifier` is whatever the bucket is keyed by — an address for anonymous
 * endpoints, a user id for authenticated ones, an email address where the thing
 * being protected belongs to an account rather than a client. It is hashed
 * before it is stored.
 */
export function consume(name: LimitName, identifier: string): Promise<RateLimitResult> {
  return limiter().consume(name, LIMITS[name], identifier);
}

/** Read a bucket without recording an attempt. */
export function peek(name: LimitName, identifier: string): Promise<RateLimitResult> {
  return limiter().peek(name, LIMITS[name], identifier);
}

/** Clear a bucket — used after a successful sign-in, and by the tests. */
export function reset(name: LimitName, identifier: string): Promise<void> {
  return limiter().reset(name, identifier);
}

/** Remove long-finished windows; the daily cron calls this. */
export function sweepRateLimits(): Promise<number> {
  return limiter().sweep();
}

/** "shared", "local", or "degraded" (shared store failing; counting per instance). */
export function rateLimitMode(): LimiterMode {
  return limiter().mode();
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
