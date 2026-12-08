/**
 * Rate limits shared through Postgres.
 *
 *   npx tsx --conditions=react-server tests/rate-limit-report.ts
 *
 * Runs the real limiter (src/lib/auth/limiter.ts) and its real SQL against a
 * real Postgres — PGlite, Postgres compiled to WebAssembly, in this process.
 * Several limiters on one database stand in for several server instances:
 * each has its own memory, as separate processes would.
 *
 * Covered: counting across instances, concurrent requests, an app restart, a
 * database restart, the database failing four ways, recovery, and that no
 * email or IP address is stored. Then a scan of the source: every expensive
 * endpoint is metered, and none shares a bucket that would lock someone out of
 * something unrelated.
 *
 * PGlite runs one statement at a time, so this proves no increment is lost to
 * the application's own logic; that two truly parallel upserts on one key
 * serialise is Postgres's guarantee for INSERT … ON CONFLICT DO UPDATE.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { RATE_LIMIT_TABLE, createLimiter, memoryCounter, type Limit, type Queryable } from "../src/lib/auth/limiter";
import { LIMITS } from "../src/lib/auth/rate-limit";
import { SCHEMA_TABLES } from "../src/lib/db/tables";

let pass = 0;
let fail = 0;
const failures: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  if (ok) pass++;
  else {
    fail++;
    failures.push(detail ? `${name} — ${detail}` : name);
  }
  console.log(`${ok ? "  PASS" : "  FAIL"}  ${name}${!ok && detail ? ` — ${detail}` : ""}`);
}

const SECRET = "test-secret-for-rate-limits-0123456789";
const LIMIT: Limit = { max: 20, windowSeconds: 3600 };

/** A limiter as one server instance would hold it: its own memory. */
function instance(db: Queryable | null, extra: Partial<Parameters<typeof createLimiter>[0]> = {}) {
  return createLimiter({ db: db ? () => db : null, secret: SECRET, memory: memoryCounter(), ...extra });
}

async function fresh(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(RATE_LIMIT_TABLE);
  return db;
}

async function main() {
  /* -------------------------------------------------- across instances --- */
  console.log("\nSHARED ACROSS INSTANCES\n" + "=".repeat(70));
  {
    const db = await fresh();
    const servers = [instance(db), instance(db), instance(db)];
    const results = [];
    for (let i = 0; i < 30; i++) results.push(await servers[i % 3].consume("analyze", LIMIT, "usr_a"));
    const allowed = results.filter((r) => r.ok).length;
    check("three instances share one count: exactly 20 of 30 allowed", allowed === 20, `allowed ${allowed}`);
    check("the 21st attempt, on whichever instance, is the first refused", results.findIndex((r) => !r.ok) === 20);
    check("refusals say when to retry", results.filter((r) => !r.ok).every((r) => r.retryAfter > 3500 && r.retryAfter <= 3600));
    check("the remaining count falls one per attempt", results.slice(0, 20).every((r, i) => r.remaining === 19 - i));
    check("another user is untouched", (await servers[1].consume("analyze", LIMIT, "usr_b")).ok);
    check("another bucket is untouched", (await servers[2].consume("cvUpload", LIMIT, "usr_a")).ok);
    check("every instance reports shared mode", servers.every((s) => s.mode() === "shared"));
  }

  /* ------------------------------------------------------- concurrency --- */
  console.log("\nCONCURRENT REQUESTS\n" + "=".repeat(70));
  {
    const db = await fresh();
    const servers = Array.from({ length: 5 }, () => instance(db));
    const burst = await Promise.all(
      Array.from({ length: 100 }, (_, i) => servers[i % servers.length].consume("analyze", LIMIT, "usr_burst")),
    );
    const allowed = burst.filter((r) => r.ok).length;
    check("100 simultaneous requests over 5 instances: exactly 20 allowed", allowed === 20, `allowed ${allowed}`);
    const { rows } = await db.query<{ count: number }>("select count from rate_limits");
    check("the stored count is exactly 100 — no increment lost", rows.length === 1 && rows[0].count === 100, JSON.stringify(rows));
    const remainders = burst.filter((r) => r.ok).map((r) => r.remaining).sort((a, b) => a - b);
    check("each allowed request saw a distinct count", new Set(remainders).size === 20 && remainders[0] === 0 && remainders[19] === 19);

    const many = await Promise.all(
      Array.from({ length: 200 }, (_, i) => servers[i % 5].consume("search", { max: 1, windowSeconds: 60 }, `usr_${i}`)),
    );
    check("200 different users at once are each allowed their first request", many.every((r) => r.ok));
  }

  /* ----------------------------------------------------------- restarts --- */
  console.log("\nRESTARTS\n" + "=".repeat(70));
  {
    const db = await fresh();
    const before = instance(db);
    for (let i = 0; i < 15; i++) await before.consume("signIn", { max: 10, windowSeconds: 900 }, "email:a@example.com");
    // A deploy or a cold start: a new process, empty memory, same database.
    const after = instance(db);
    const peek = await after.peek("signIn", { max: 10, windowSeconds: 900 }, "email:a@example.com");
    check("an app restart does not forgive a locked-out account", !peek.ok && peek.remaining === 0);
    check("…and the next attempt is still refused", !(await after.consume("signIn", { max: 10, windowSeconds: 900 }, "email:a@example.com")).ok);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hl-ratelimit-"));
    try {
      const disk = new PGlite(dir);
      await disk.exec(RATE_LIMIT_TABLE);
      const one = instance(disk);
      for (let i = 0; i < 7; i++) await one.consume("analyze", LIMIT, "usr_disk");
      await disk.close();
      // The database itself restarts.
      const reopened = new PGlite(dir);
      const two = instance(reopened);
      const next = await two.consume("analyze", LIMIT, "usr_disk");
      check("a database restart keeps the count: 8th attempt sees 12 left", next.ok && next.remaining === 12, JSON.stringify(next));
      await reopened.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }

    const windowEnd = instance(db);
    for (let i = 0; i < 25; i++) await windowEnd.consume("analyze", LIMIT, "usr_window");
    await db.query("update rate_limits set reset_at = now() - interval '1 second'");
    const reopenedWindow = await windowEnd.consume("analyze", LIMIT, "usr_window");
    check("when the window ends the count starts again", reopenedWindow.ok && reopenedWindow.remaining === 19);

    await db.query("update rate_limits set reset_at = now() - interval '2 hours'");
    const removed = await windowEnd.sweep();
    const { rows } = await db.query<{ n: number }>("select count(*)::int as n from rate_limits");
    check("the sweep deletes windows that ended over an hour ago", removed > 0 && rows[0].n === 0, `removed ${removed}, left ${rows[0].n}`);

    await windowEnd.consume("signIn", LIMIT, "email:b@example.com");
    await windowEnd.reset("signIn", "email:b@example.com");
    const cleared = await instance(db).peek("signIn", LIMIT, "email:b@example.com");
    check("reset on one instance clears the bucket for all", cleared.ok && cleared.remaining === LIMIT.max);
  }

  /* ------------------------------------------------------------ privacy --- */
  console.log("\nWHAT IS STORED\n" + "=".repeat(70));
  {
    const db = await fresh();
    const limiter = instance(db);
    await limiter.consume("signIn", LIMIT, "email:priya.shah@example.com");
    await limiter.consume("signInCaller", LIMIT, "ip:203.0.113.42");
    const { rows } = await db.query<{ key: string }>("select key from rate_limits");
    const stored = rows.map((r) => r.key).join(" ");
    check("no email address is stored", !/priya|example\.com|@/.test(stored), stored);
    check("no IP address is stored", !/203\.0\.113/.test(stored), stored);
    const other = createLimiter({ db: () => db, secret: "a-different-secret-0123456789abcdef", memory: memoryCounter() });
    check("a different secret gives a different key", (await other.consume("signIn", LIMIT, "email:priya.shah@example.com")).remaining === LIMIT.max - 1);
  }

  /* ----------------------------------------------------------- failures --- */
  console.log("\nDATABASE FAILURES\n" + "=".repeat(70));
  {
    const errors: unknown[] = [];
    const down: Queryable = { query: async () => { throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" }); } };
    const limiter = instance(down, { onError: (e) => errors.push(e) });
    const first = await limiter.consume("analyze", LIMIT, "usr_outage");
    check("an unreachable database does not block a legitimate request", first.ok && first.remaining === 19);
    let last = first;
    for (let i = 1; i < 25; i++) last = await limiter.consume("analyze", LIMIT, "usr_outage");
    check("…and the expensive endpoint is still capped, per instance", !last.ok);
    check("the outage is reported once, not once per request", errors.length === 1, `${errors.length} reports`);
    check("the limiter says it is degraded", limiter.mode() === "degraded");

    let calls = 0;
    const hanging: Queryable = { query: () => { calls++; return new Promise(() => {}); } };
    const slow = instance(hanging, { timeoutMs: 80 });
    const started = performance.now();
    const answer = await slow.consume("analyze", LIMIT, "usr_slow");
    const waited = performance.now() - started;
    check("a database that never answers costs at most the timeout", answer.ok && waited < 400, `${Math.round(waited)} ms`);
    await slow.consume("analyze", LIMIT, "usr_slow");
    check("…and is not asked again during the cooldown", calls === 1, `${calls} calls`);

    const unmigrated = new PGlite();
    const noTable = instance(unmigrated, { onError: (e) => errors.push(e) });
    const beforeMigration = await noTable.consume("signIn", LIMIT, "email:c@example.com");
    check("before the table exists (not yet migrated), requests are counted locally", beforeMigration.ok && noTable.mode() === "degraded");
    const missing = errors.at(-1) as { code?: string } | undefined;
    check("…and the error says the table is missing (42P01)", missing?.code === "42P01", String(missing?.code));
    check("…and names the command that fixes it", /db:migrate/.test(String((missing as Error | undefined)?.message)));

    let at = 0;
    let asked = 0;
    const noTableYet: Queryable = { query: () => { asked++; return Promise.reject(Object.assign(new Error("relation does not exist"), { code: "42P01" })); } };
    const waiting = instance(noTableYet, { now: () => at });
    await waiting.consume("analyze", LIMIT, "usr_m");
    at += 5 * 60_000;
    await waiting.consume("analyze", LIMIT, "usr_m");
    at += 6 * 60_000;
    await waiting.consume("analyze", LIMIT, "usr_m");
    check("an unmigrated table is checked every 10 minutes, not every 30 seconds", asked === 2, `${asked} queries`);

    const throwsOnConnect = createLimiter({ db: () => { throw new Error("DATABASE_URL is not set"); }, secret: SECRET, memory: memoryCounter() });
    check("a pool that cannot even be created is a failure, not a crash", (await throwsOnConnect.consume("analyze", LIMIT, "usr_x")).ok);

    // Recovery: the database comes back after the cooldown.
    let clock = 1_000_000;
    let healthy = false;
    const realDb = await fresh();
    const flaky: Queryable = {
      query: (text, values) => (healthy ? realDb.query(text, values) : Promise.reject(new Error("timeout"))),
    };
    const recovering = instance(flaky, { now: () => clock, cooldownMs: 30_000 });
    await recovering.consume("analyze", LIMIT, "usr_r");
    healthy = true;
    clock += 10_000;
    await recovering.consume("analyze", LIMIT, "usr_r");
    const { rows: during } = await realDb.query("select 1 from rate_limits");
    check("inside the cooldown the database is left alone", during.length === 0 && recovering.mode() === "degraded");
    clock += 25_000;
    await recovering.consume("analyze", LIMIT, "usr_r");
    const { rows: afterRows } = await realDb.query<{ count: number }>("select count from rate_limits");
    check("after the cooldown counting returns to the database", afterRows.length === 1 && afterRows[0].count === 1 && recovering.mode() === "shared");

    const local = instance(null);
    for (let i = 0; i < 20; i++) await local.consume("analyze", LIMIT, "usr_local");
    check("with no database (local JSON store) the limit still holds", !(await local.consume("analyze", LIMIT, "usr_local")).ok && local.mode() === "local");
  }

  /* ------------------------------------------------------------- policy --- */
  console.log("\nPOLICY\n" + "=".repeat(70));
  {
    check("an address bucket is looser than the account bucket it backs (sign-in)", LIMITS.signInCaller.max >= 3 * LIMITS.signIn.max);
    check("an address bucket is looser than the account bucket it backs (reset)", LIMITS.passwordResetRequestCaller.max >= 3 * LIMITS.passwordResetRequest.max);
    check("ten people behind one address can sign up together", LIMITS.signUp.max >= 10);
    check("a fast typist cannot exhaust search (5 a second for 3 minutes)", LIMITS.search.max >= 5 * 180);

    const root = path.resolve("src/app");
    const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
    const metered: [string, string][] = [
      ["api/analyze/route.ts", "analyze"],
      ["api/cv/route.ts", "cvUpload"],
      ["api/linkedin/route.ts", "cvUpload"],
      ["api/interview/route.ts", "interviewAnswer"],
      ["api/extension/capture/route.ts", "extensionCapture"],
      ["api/extension/token/route.ts", "extensionExchange"],
      ["api/client-error/route.ts", "clientError"],
      ["api/search/route.ts", "search"],
      ["(app)/inbox/watch-actions.ts", "discoveryPoll"],
      ["(app)/settings/calendar-actions.ts", "calendarSync"],
      ["(app)/cv/actions.ts", "cvEdit"],
      ["(auth)/actions.ts", "signIn"],
      ["(auth)/actions.ts", "signInCaller"],
      ["(auth)/actions.ts", "signUp"],
      ["(auth)/reset-actions.ts", "passwordResetRequest"],
      ["(auth)/reset-actions.ts", "passwordResetRequestCaller"],
      ["(auth)/reset-actions.ts", "passwordResetSubmit"],
    ];
    for (const [file, bucket] of metered) {
      check(`${file} is metered by "${bucket}"`, read(file).includes(`consume("${bucket}"`));
    }
    const watch = read("(app)/inbox/watch-actions.ts") + read("(app)/settings/calendar-actions.ts");
    check("watching companies and syncing a calendar never spend job checks", !watch.includes('consume("analyze"'));

    // Every call is awaited: an un-awaited consume is a Promise, and a Promise
    // has no `.ok`, which would refuse everyone.
    const sources: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.tsx?$/.test(entry.name)) sources.push(full);
      }
    };
    walk(root);
    const unawaited = sources.filter((file) =>
      /\bconsume\(\s*"/.test(
        fs
          .readFileSync(file, "utf8")
          .replace(/await\s+Promise\.all\(\[[\s\S]*?\]\)/g, "")
          .replace(/await\s+consume\(/g, ""),
      ),
    );
    check("every consume() in the app is awaited", unawaited.length === 0, unawaited.map((f) => path.relative(root, f)).join(", "));

    const schema = fs.readFileSync(path.resolve("src/lib/db/schema.sql"), "utf8");
    check("schema.sql creates rate_limits", /create table if not exists rate_limits/.test(schema));
    check("…with row level security, like every other table", /alter table rate_limits enable row level security/.test(schema));
    const declared = [...schema.matchAll(/create table if not exists\s+([a-z_]+)/gi)].map((m) => m[1]).sort();
    check("the health check asks for exactly the tables schema.sql creates", JSON.stringify(declared) === JSON.stringify([...SCHEMA_TABLES].sort()), declared.join(","));
    const secured = [...schema.matchAll(/alter table\s+([a-z_]+)\s+enable row level security/gi)].map((m) => m[1]).sort();
    check("every table has row level security", JSON.stringify(secured) === JSON.stringify(declared), secured.join(","));
  }

  console.log(`\n${"=".repeat(70)}\n${pass} passed, ${fail} failed`);
  if (fail) {
    console.log("\nFailures:\n  " + failures.join("\n  "));
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
