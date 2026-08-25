/**
 * Move the JSON file store into Postgres.
 *
 *   node scripts/migrate-to-postgres.mjs                 # dry run, reports only
 *   node scripts/migrate-to-postgres.mjs --apply         # writes
 *   node scripts/migrate-to-postgres.mjs --apply --reset # drops the tables first
 *
 * Reads DATABASE_URL from the environment or from .env.local.
 *
 * ## Design notes
 *
 * **Dry run by default.** The destination may already hold real accounts, and a
 * migration script whose default is to write is one keystroke from overwriting
 * them. Nothing is written until `--apply`.
 *
 * **Idempotent.** Every insert is `on conflict do update`, so re-running after
 * a partial failure resumes rather than erroring out halfway.
 *
 * **Ordered by dependency.** Users, then analyses, then applications and
 * simulations — the foreign keys require it, and an application whose analysis
 * is missing would otherwise abort the run.
 *
 * **Verified afterwards.** It counts both sides and compares. A migration that
 * reports success without checking is how you find out weeks later that a table
 * was empty.
 *
 * Plain JavaScript rather than TypeScript so it runs with bare `node`, with no
 * build step and no loader, at the moment you most want it to just work.
 */

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const APPLY = process.argv.includes("--apply");
const RESET = process.argv.includes("--reset");

const ROOT = process.cwd();
const DATA_FILE = path.join(ROOT, ".data", "hirelens.json");
const SCHEMA_FILE = path.join(ROOT, "src", "lib", "db", "schema.sql");

/* ------------------------------------------------------------- env --- */

function connectionString() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  for (const file of [".env.local", ".env"]) {
    const full = path.join(ROOT, file);
    if (!existsSync(full)) continue;
    for (const line of readFileSync(full, "utf8").split(/\r?\n/)) {
      const match = /^\s*DATABASE_URL\s*=\s*(.+?)\s*$/.exec(line);
      if (match) return match[1].replace(/^["']|["']$/g, "");
    }
  }
  return null;
}

/* ------------------------------------------------------------ main --- */

const url = connectionString();
if (!url) {
  console.error(
    "DATABASE_URL is not set.\n" +
      "Put it in .env.local, or pass it inline:\n" +
      '  DATABASE_URL="postgresql://..." node scripts/migrate-to-postgres.mjs',
  );
  process.exit(1);
}

if (!existsSync(DATA_FILE)) {
  console.error(`No JSON store found at ${DATA_FILE} — nothing to migrate.`);
  process.exit(1);
}

const db = JSON.parse(readFileSync(DATA_FILE, "utf8"));
const users = db.users ?? [];
const analyses = db.analyses ?? [];
const applications = db.applications ?? [];
const simulations = db.simulations ?? [];
const documentVersion = db.schemaVersion ?? 1;

console.log("Source: " + DATA_FILE);
console.log(
  `  users ${users.length} · analyses ${analyses.length} · applications ${applications.length} · simulations ${simulations.length}`,
);
console.log(`  document schema version: ${documentVersion}`);
/*
 * The target is deliberately not printed — not even with the password masked.
 *
 * A masked string still exposes the host and the database user, and this output
 * lands in terminal transcripts, CI logs and screenshots. Confirming that a
 * connection string was found is all the operator needs; if the wrong database
 * is configured, that is a problem with the environment, not something this
 * line would have caught.
 */
console.log("Target: DATABASE_URL (value not shown)");
console.log(APPLY ? (RESET ? "\nMode: APPLY (with reset)\n" : "\nMode: APPLY\n") : "\nMode: dry run — nothing will be written\n");

const pool = new pg.Pool({
  connectionString: url,
  max: 3,
  ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: false },
});

/* Analyses reference users; applications reference both. Anything orphaned is
   reported rather than silently dropped — an orphan usually means the source
   file is inconsistent, which is worth knowing before it becomes rows. */
const userIds = new Set(users.map((u) => u.id));
const analysisIds = new Set(analyses.map((a) => a.id));

const orphanAnalyses = analyses.filter((a) => !userIds.has(a.userId));
const orphanApplications = applications.filter((a) => !userIds.has(a.userId));
const danglingLinks = applications.filter(
  (a) => a.analysisId && !analysisIds.has(a.analysisId),
);
const orphanSimulations = simulations.filter((s) => !userIds.has(s.userId));

if (orphanAnalyses.length || orphanApplications.length || orphanSimulations.length) {
  console.log("Orphaned records (no matching user) — these will be skipped:");
  if (orphanAnalyses.length) console.log(`  analyses: ${orphanAnalyses.length}`);
  if (orphanApplications.length) console.log(`  applications: ${orphanApplications.length}`);
  if (orphanSimulations.length) console.log(`  simulations: ${orphanSimulations.length}`);
  console.log("");
}
if (danglingLinks.length) {
  console.log(
    `${danglingLinks.length} application(s) point at a missing analysis — the link will be nulled, the row kept.\n`,
  );
}

if (!APPLY) {
  console.log("Dry run complete. Re-run with --apply to write.");
  await pool.end();
  process.exit(0);
}

const client = await pool.connect();
try {
  if (RESET) {
    console.log("Dropping existing tables…");
    await client.query(
      "drop table if exists simulations, applications, analyses, users cascade",
    );
  }

  console.log("Applying schema…");
  await client.query(readFileSync(SCHEMA_FILE, "utf8"));

  await client.query("begin");

  console.log(`Users (${users.length})…`);
  for (const u of users) {
    await client.query(
      `insert into users (id, email, name, password_hash, provider, created_at, onboarded, plan, profile, cv)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       on conflict (id) do update set
         email = excluded.email, name = excluded.name,
         password_hash = excluded.password_hash, provider = excluded.provider,
         onboarded = excluded.onboarded, plan = excluded.plan,
         profile = excluded.profile, cv = excluded.cv`,
      [
        u.id,
        String(u.email).trim().toLowerCase(),
        u.name,
        u.passwordHash ?? null,
        u.provider ?? "password",
        u.createdAt,
        Boolean(u.onboarded),
        u.plan ?? "free",
        u.profile ?? null,
        u.cv ?? null,
      ],
    );
  }

  console.log(`Analyses (${analyses.length - orphanAnalyses.length})…`);
  for (const a of analyses) {
    if (!userIds.has(a.userId)) continue;
    // Prefer the version on the record; fall back to the document's.
    const version = a.schemaVersion ?? documentVersion;
    await client.query(
      `insert into analyses (id, user_id, created_at, schema_version, data)
       values ($1,$2,$3,$4,$5)
       on conflict (id) do update set
         schema_version = excluded.schema_version, data = excluded.data`,
      [a.id, a.userId, a.createdAt, version, { ...a, schemaVersion: version }],
    );
  }

  console.log(`Applications (${applications.length - orphanApplications.length})…`);
  for (const app of applications) {
    if (!userIds.has(app.userId)) continue;
    const analysisId = app.analysisId && analysisIds.has(app.analysisId) ? app.analysisId : null;
    await client.query(
      `insert into applications (id, user_id, analysis_id, stage, updated_at, data)
       values ($1,$2,$3,$4,$5,$6)
       on conflict (id) do update set
         analysis_id = excluded.analysis_id, stage = excluded.stage,
         updated_at = excluded.updated_at, data = excluded.data`,
      [app.id, app.userId, analysisId, app.stage, app.updatedAt, { ...app, analysisId }],
    );
  }

  console.log(`Simulations (${simulations.length - orphanSimulations.length})…`);
  for (const s of simulations) {
    if (!userIds.has(s.userId)) continue;
    await client.query(
      `insert into simulations (id, user_id, analysis_id, started_at, data)
       values ($1,$2,$3,$4,$5)
       on conflict (id) do update set data = excluded.data`,
      [s.id, s.userId, s.analysisId ?? null, s.startedAt, s],
    );
  }

  await client.query("commit");
} catch (error) {
  await client.query("rollback").catch(() => undefined);
  console.error("\nMigration failed and was rolled back:\n", error);
  client.release();
  await pool.end();
  process.exit(1);
} finally {
  client.release();
}

/* --------------------------------------------------------- verify --- */

console.log("\nVerifying…");
const expected = {
  users: users.length,
  analyses: analyses.length - orphanAnalyses.length,
  applications: applications.length - orphanApplications.length,
  simulations: simulations.length - orphanSimulations.length,
};

let ok = true;
for (const [table, want] of Object.entries(expected)) {
  const { rows } = await pool.query(`select count(*)::int as n from ${table}`);
  const got = rows[0].n;
  const match = got === want;
  if (!match) ok = false;
  console.log(`  ${table.padEnd(13)} expected ${want}, found ${got}  ${match ? "ok" : "MISMATCH"}`);
}

await pool.end();

if (!ok) {
  console.error("\nCounts do not match. Do not point production at this database yet.");
  process.exit(1);
}

console.log("\nMigrated. Set DATABASE_URL in your deployment and the app will use Postgres.");
console.log("Keep .data/hirelens.json until you have confirmed the live site works.");
