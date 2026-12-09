import { NextResponse } from "next/server";
import { backendName } from "@/lib/db/store";
import { siteOrigin } from "@/lib/site";
import { encryptionConfigured } from "@/lib/crypto/secrets";
import { googleConfig } from "@/lib/google/oauth";
import { reportError } from "@/lib/observability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Is this deployment actually wired up?
 *
 * Written for one specific moment: the first request after pointing the app at
 * a real database. Without it, "did the connection string work?" is answered by
 * signing up and hoping, and a misconfigured deployment looks identical to a
 * working one until someone loses an account.
 *
 * It reports which backend is live, whether the database answers, and whether
 * the two settings that are dangerous when wrong — the demo account and
 * self-serve Pro — are off. It deliberately returns no counts, no names and no
 * connection string: this endpoint is public, and a health check that leaks the
 * shape of your data is a worse problem than the one it solves.
 *
 * 503 when the database is unreachable, so an uptime monitor can watch it.
 */
export async function GET() {
  const production = process.env.NODE_ENV === "production";

  /*
   * Selecting the backend can throw — that is the point of the guard in
   * `store.ts`, which refuses to fall back to the JSON file in production.
   *
   * A health check must survive it. The first version let the throw escape and
   * returned a bare 500, which is the single least useful response to "why is
   * my deployment broken": it looks identical to a crash in any other part of
   * the app. Catching it turns the most likely launch-day misconfiguration into
   * a sentence naming the missing variable.
   */
  let backend: string;
  try {
    backend = backendName();
  } catch (error) {
    return NextResponse.json(
      {
        status: "misconfigured",
        backend: "none",
        database: "unavailable",
        detail:
          error instanceof Error ? error.message.split(".")[0] : "storage unavailable",
      },
      { status: 503 },
    );
  }

  let database: "ok" | "unreachable" | "unmigrated" | "not-applicable" = "not-applicable";
  let detail: string | undefined;
  /*
   * Whether every table the code expects exists. Only a yes or no: which
   * tables are missing is for whoever runs `npm run db:migrate`, not for a
   * public endpoint.
   */
  let schema: "current" | "behind" | "unknown" | "not-applicable" = "not-applicable";
  if (backend === "postgres") {
    try {
      const { pingDatabase, missingTables } = await import("@/lib/db/pg-backend");
      await pingDatabase();
      database = "ok";
      schema = (await missingTables()).length ? "behind" : "current";
      if (schema === "behind") detail = "The database is missing tables this version uses. Run: npm run db:migrate";
    } catch (error) {
      schema = "unknown";
      const { SchemaMissingError } = await import("@/lib/db/pg-backend");
      if (error instanceof SchemaMissingError) {
        database = "unmigrated";
        detail = error.message;
      } else {
        reportError("database", error, { route: "/api/health" });
        database = "unreachable";
      }
    }
  }

  const body = {
    status: database === "unreachable" || database === "unmigrated" || schema === "behind" ? "degraded" : "ok",
    backend,
    database,
    schema,
    /*
     * "shared": one count across every instance. "per-instance": each process
     * counts alone — the local JSON store, or a database without the
     * rate_limits table yet.
     */
    rateLimits: backend === "postgres" && schema === "current" ? "shared" : "per-instance",
    /* Which commit is serving, so a deploy can be checked rather than assumed.
       Vercel sets this; it is null anywhere else. */
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    ...(detail ? { detail } : {}),
    // Both of these are safe in development and dangerous in production, so the
    // check reports them rather than assuming whoever deployed remembered.
    demoAccount: process.env.HIRELENS_DEMO === "1" || (!production && process.env.HIRELENS_DEMO !== "0"),
    selfServePro:
      process.env.HIRELENS_SELF_SERVE_PRO === "1" ||
      (!production && process.env.HIRELENS_SELF_SERVE_PRO !== "0"),
    modelConfigured: Boolean(process.env.ANTHROPIC_API_KEY),
    // Without a mail provider, password reset cannot reach anyone: the page
    // says so, but whoever runs the deployment should know before a user does.
    emailConfigured: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM),
    // Without it, connecting a calendar is refused rather than storing tokens
    // in the clear.
    // Set and well-formed: a short passphrase is "set" but fails on first use.
    tokenEncryptionConfigured: Boolean(process.env.TOKEN_ENCRYPTION_KEY?.trim()) && encryptionConfigured(),
    // Google keys and a usable encryption key, so the Connect button works.
    calendarConfigured: Boolean(googleConfig()),
    // The address the app puts in emails and the sitemap. Fixed at build time,
    // so if this says localhost the fix is a rebuild with the variable set,
    // not a restart.
    origin: siteOrigin(),
  };

  return NextResponse.json(body, { status: database === "ok" || database === "not-applicable" ? 200 : 503 });
}
