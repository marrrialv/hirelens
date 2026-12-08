import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { drain, registeredKinds } from "@/lib/jobs/runner";
/*
 * Importing this registers the discovery handlers.
 *
 * Handlers register themselves at module load, so a kind whose module is never
 * imported is a kind the runner has never heard of — and `drain` parks those
 * jobs as failed. This import is the registration.
 */
import { sweepDiscovery } from "@/lib/discovery/poll";
/* Same reason: importing the module is what registers `calendar.sync`. */
import { sweepCalendars } from "@/lib/google/sync";
import { reportError } from "@/lib/observability";
import { sweepRateLimits } from "@/lib/auth/rate-limit";

/**
 * The queue's heartbeat.
 *
 * A scheduler calls this on an interval and it drains a bounded batch.
 *
 * Once a day, at 07:00 UTC (vercel.json). It was every 15 minutes, which
 * Vercel's Hobby plan refuses to deploy ("limited to daily cron jobs"). The
 * queue only carries job-match discovery and calendar sync — a job check
 * never waits on it — so on Hobby new matches arrive daily. On Pro, set the
 * schedule back to a shorter interval. Nothing
 * else in the product is allowed to reach it, because a public endpoint that
 * runs arbitrary queued work on demand is a way to make the application do a
 * lot of expensive things very quickly.
 *
 * ## Authorisation
 *
 * A shared secret in `Authorization: Bearer`, compared in constant time.
 * Vercel's cron sends exactly that header when `CRON_SECRET` is set, so the
 * same check serves both the platform scheduler and a manual curl during
 * development.
 *
 * With no secret configured the route refuses in production and allows in
 * development. That asymmetry is deliberate: locally you want to be able to hit
 * it, and in production an unset secret is a misconfiguration that should fail
 * closed rather than quietly expose the endpoint.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET;

  if (!secret) return process.env.NODE_ENV !== "production";

  const header = request.headers.get("authorization") ?? "";
  const offered = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!offered) return false;

  const a = Buffer.from(offered);
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  if (!authorised(request)) {
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });
  }

  const started = Date.now();
  try {
    /* Queue whatever is due, then drain — so a search that came due a second
       ago is polled on this run rather than the next one. */
    const swept = await sweepDiscovery();
    const calendars = await sweepCalendars();
    const report = await drain(10);
    // Finished rate-limit windows. Never fails the drain: a stale row only
    // costs a few bytes until tomorrow.
    const rateLimitRows = await sweepRateLimits().catch(() => 0);
    return NextResponse.json({
      ok: true,
      ms: Date.now() - started,
      registered: registeredKinds(),
      swept,
      calendars,
      rateLimitRows,
      ...report,
    });
  } catch (error) {
    /*
     * A drain that cannot even claim work — the database is unreachable — is
     * reported as a 500 so an uptime check on this URL is meaningful. Handler
     * failures are not: those are already recorded on their rows and a batch
     * containing one is still a successful drain.
     */
    reportError("cron", error, { route: "/api/cron/drain" });
    return NextResponse.json(
      { ok: false, error: "Drain failed." },
      { status: 500 },
    );
  }
}
