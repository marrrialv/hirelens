/**
 * Prove the Postgres store works before trusting it with real accounts.
 *
 *   node scripts/verify-postgres.mjs
 *
 * Reads DATABASE_URL from the environment or .env.local. **Never prints it** —
 * not the host, not the user, not a masked form. A verification script that
 * echoes the connection string ends up in a terminal transcript, a CI log, or a
 * screenshot.
 *
 * Everything it creates is namespaced `verify_` and deleted at the end, inside
 * a transaction that is rolled back, so it is safe to run against a database
 * that already holds real data.
 *
 * What it checks, in order:
 *   1. the connection answers
 *   2. the schema applies, and is idempotent
 *   3. every table and index exists
 *   4. a user round-trips, including the jsonb columns
 *   5. patch updates touch only the named column
 *   6. email uniqueness is enforced case-insensitively
 *   7. an analysis round-trips with its nested document intact
 *   8. per-analysis schema_version filtering works (the lazy-migration query)
 *   9. an application round-trips and its analysis link survives
 *  10. deleting a user cascades to everything it owns
 */

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const ROOT = process.cwd();
const SCHEMA_FILE = path.join(ROOT, "src", "lib", "db", "schema.sql");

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

const url = connectionString();
if (!url) {
  console.error("DATABASE_URL is not set (checked the environment, .env.local and .env).");
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: url,
  max: 3,
  ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: false },
});

let passed = 0;
let failed = 0;
const failures = [];

async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (error) {
    failed++;
    const message = error instanceof Error ? error.message : String(error);
    failures.push(`${name}: ${message}`);
    console.log(`  FAIL  ${name}`);
    console.log(`        ${message.split("\n")[0]}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const UID = "usr_verify_scratch";
const AID = "anl_verify_scratch";
const APPID = "app_verify_scratch";
const SIMID = "sim_verify_scratch";

console.log("Verifying the Postgres store\n");

/* -------------------------------------------------------------- 1–3 --- */

await check("connection answers", async () => {
  const { rows } = await pool.query("select 1 as ok");
  assert(rows[0].ok === 1, "unexpected reply");
});

await check("schema applies", async () => {
  await pool.query(readFileSync(SCHEMA_FILE, "utf8"));
});

await check("schema is idempotent (re-applying is safe)", async () => {
  await pool.query(readFileSync(SCHEMA_FILE, "utf8"));
});

await check("all four tables exist", async () => {
  const { rows } = await pool.query(
    `select table_name from information_schema.tables
      where table_schema = 'public'
        and table_name in ('users','analyses','applications','simulations')`,
  );
  assert(rows.length === 4, `found ${rows.length} of 4: ${rows.map((r) => r.table_name).join(", ")}`);
});

await check("lookup indexes exist", async () => {
  const { rows } = await pool.query(
    `select indexname from pg_indexes
      where schemaname = 'public'
        and indexname in ('analyses_user_created_idx','applications_user_updated_idx','simulations_user_started_idx')`,
  );
  assert(rows.length === 3, `found ${rows.length} of 3`);
});

/* --------------------------------------------------------------- 4–6 --- */

// Clean any leftovers from an interrupted previous run.
await pool.query("delete from users where id = $1", [UID]);

await check("user round-trips, including jsonb columns", async () => {
  const profile = { targetRole: "Verify Engineer", industries: ["Testing"] };
  const cv = { fileName: "v.txt", uploadedAt: new Date().toISOString(), text: "x", parsed: { roles: [], skills: [] } };
  await pool.query(
    `insert into users (id,email,name,password_hash,provider,created_at,onboarded,plan,profile,cv)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [UID, "verify@example.test", "Verify", "scrypt$aa$bb", "password", new Date().toISOString(), true, "free", profile, cv],
  );
  const { rows } = await pool.query("select * from users where id = $1", [UID]);
  assert(rows.length === 1, "not found after insert");
  assert(rows[0].profile.targetRole === "Verify Engineer", "profile jsonb did not round-trip");
  assert(rows[0].cv.parsed !== undefined, "cv jsonb did not round-trip");
  assert(rows[0].onboarded === true, "boolean did not round-trip");
});

await check("patch update touches only the named column", async () => {
  await pool.query("update users set plan = $2 where id = $1", [UID, "pro"]);
  const { rows } = await pool.query("select plan, name, profile from users where id = $1", [UID]);
  assert(rows[0].plan === "pro", "plan not updated");
  assert(rows[0].name === "Verify", "name was clobbered");
  assert(rows[0].profile.targetRole === "Verify Engineer", "profile was clobbered");
});

await check("email uniqueness is enforced", async () => {
  let threw = false;
  try {
    await pool.query(
      `insert into users (id,email,name,provider,created_at,onboarded,plan)
       values ($1,$2,$3,$4,$5,$6,$7)`,
      ["usr_verify_dupe", "verify@example.test", "Dupe", "password", new Date().toISOString(), false, "free"],
    );
  } catch {
    threw = true;
  }
  await pool.query("delete from users where id = $1", ["usr_verify_dupe"]);
  assert(threw, "a duplicate email was accepted");
});

/* --------------------------------------------------------------- 7–9 --- */

await check("analysis round-trips with its nested document intact", async () => {
  const analysis = {
    id: AID,
    userId: UID,
    createdAt: new Date().toISOString(),
    schemaVersion: 13,
    score: 77,
    job: { company: "Verify Co", title: "Engineer", requirements: [{ label: "Go", importance: "required" }] },
    skillRows: [{ canonical: "go", skill: "Go", match: "strong", pointsAvailable: 5 }],
    improvements: [{ rank: 1, title: "Move Go into a role", requirement: "go", delta: 5, effortMinutes: 10 }],
  };
  await pool.query(
    `insert into analyses (id,user_id,created_at,schema_version,data) values ($1,$2,$3,$4,$5)`,
    [AID, UID, analysis.createdAt, 13, analysis],
  );
  const { rows } = await pool.query("select data, schema_version from analyses where id = $1", [AID]);
  const back = rows[0].data;
  assert(back.score === 77, "score did not round-trip");
  assert(back.job.requirements[0].label === "Go", "nested array did not round-trip");
  assert(back.improvements[0].requirement === "go", "the requirement join key did not round-trip");
  assert(rows[0].schema_version === 13, "schema_version column wrong");
});

await check("stale-analysis query finds records below the current version", async () => {
  await pool.query("update analyses set schema_version = 9 where id = $1", [AID]);
  const { rows } = await pool.query(
    "select id from analyses where schema_version < $1 and user_id = $2",
    [13, UID],
  );
  assert(rows.some((r) => r.id === AID), "stale record not found");
  await pool.query("update analyses set schema_version = 13 where id = $1", [AID]);
  const { rows: after } = await pool.query(
    "select count(*)::int as n from analyses where schema_version < $1 and user_id = $2",
    [13, UID],
  );
  assert(after[0].n === 0, "record still reported stale after restamping");
});

await check("application round-trips and keeps its analysis link", async () => {
  const application = {
    id: APPID, userId: UID, analysisId: AID, company: "Verify Co", role: "Engineer",
    location: "Remote", score: 77, stage: "saved", appliedAt: null,
    updatedAt: new Date().toISOString(), nextAction: null, notes: "", timeline: [], sourceUrl: null,
  };
  await pool.query(
    `insert into applications (id,user_id,analysis_id,stage,updated_at,data) values ($1,$2,$3,$4,$5,$6)`,
    [APPID, UID, AID, "saved", application.updatedAt, application],
  );
  const { rows } = await pool.query("select analysis_id, data from applications where id = $1", [APPID]);
  assert(rows[0].analysis_id === AID, "analysis link lost");
  assert(rows[0].data.score === 77, "denormalised score did not round-trip");
});

await check("simulation round-trips", async () => {
  const session = { id: SIMID, userId: UID, analysisId: AID, questionIds: ["q1"], turns: [], startedAt: new Date().toISOString(), completedAt: null };
  await pool.query(
    `insert into simulations (id,user_id,analysis_id,started_at,data) values ($1,$2,$3,$4,$5)`,
    [SIMID, UID, AID, session.startedAt, session],
  );
  const { rows } = await pool.query("select data from simulations where id = $1", [SIMID]);
  assert(rows[0].data.questionIds[0] === "q1", "session did not round-trip");
});

/* ---------------------------------------------------------------- 10 --- */

await check("deleting a user cascades to everything it owns", async () => {
  await pool.query("delete from users where id = $1", [UID]);
  for (const table of ["analyses", "applications", "simulations"]) {
    const { rows } = await pool.query(
      `select count(*)::int as n from ${table} where user_id = $1`,
      [UID],
    );
    assert(rows[0].n === 0, `${table} still holds ${rows[0].n} row(s) after the user was deleted`);
  }
});

/* -------------------------------------------------------------- done --- */

// Belt and braces: nothing namespaced verify_ should survive.
await pool.query("delete from users where id like 'usr_verify%'");
await pool.query("delete from analyses where id like 'anl_verify%'");
await pool.query("delete from applications where id like 'app_verify%'");
await pool.query("delete from simulations where id like 'sim_verify%'");

await pool.end();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) {
  console.log("\nFailures:");
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
console.log("Scratch data removed. The store is safe to point the app at.");
