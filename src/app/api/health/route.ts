import { NextResponse } from "next/server";
import { backendName } from "@/lib/db/store";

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

  let database: "ok" | "unreachable" | "not-applicable" = "not-applicable";
  if (backend === "postgres") {
    try {
      const { pingDatabase } = await import("@/lib/db/pg-backend");
      await pingDatabase();
      database = "ok";
    } catch (error) {
      console.error("[hirelens] health check could not reach the database:", error);
      database = "unreachable";
    }
  }

  const body = {
    status: database === "unreachable" ? "degraded" : "ok",
    backend,
    database,
    // Both of these are safe in development and dangerous in production, so the
    // check reports them rather than assuming whoever deployed remembered.
    demoAccount: process.env.HIRELENS_DEMO === "1" || (!production && process.env.HIRELENS_DEMO !== "0"),
    selfServePro:
      process.env.HIRELENS_SELF_SERVE_PRO === "1" ||
      (!production && process.env.HIRELENS_SELF_SERVE_PRO !== "0"),
    modelConfigured: Boolean(process.env.ANTHROPIC_API_KEY),
  };

  return NextResponse.json(body, { status: database === "unreachable" ? 503 : 200 });
}
