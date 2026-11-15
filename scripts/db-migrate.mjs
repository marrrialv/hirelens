#!/usr/bin/env node
/**
 * Apply the schema to the database in DATABASE_URL.
 *
 *   npm run db:migrate
 *
 * `src/lib/db/schema.sql` is written to be re-runnable — every statement is
 * `create … if not exists` — so this is safe on an empty database and on one
 * that is already current. It replaces the "paste it into the SQL editor"
 * step: a deploy pipeline can run it, and so can a person who has just
 * created the database, and both get the same result.
 *
 * Reads only DATABASE_URL. Prints each table the schema declares and whether
 * it exists afterwards, so a partial failure is visible rather than silent.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const here = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.resolve(here, "..", "src", "lib", "db", "schema.sql");

/* Same rule as src/lib/db/url.ts: either variable, and no sslmode (the pool sets TLS itself). */
function cleanUrl(raw) {
  try {
    const url = new URL(raw);
    url.searchParams.delete("sslmode");
    return url.toString();
  } catch {
    return raw;
  }
}

const rawUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const connectionString = rawUrl ? cleanUrl(rawUrl) : undefined;
if (!connectionString) {
  console.error("DATABASE_URL (or POSTGRES_URL) is not set. Nothing to migrate.");
  process.exit(2);
}

const sql = fs.readFileSync(schemaPath, "utf8");
const tables = [...sql.matchAll(/create table if not exists\s+([a-z_]+)/gi)].map((m) => m[1]);

const client = new pg.Client({
  connectionString,
  ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? undefined : { rejectUnauthorized: false },
});

try {
  await client.connect();
  await client.query("begin");
  await client.query(sql);
  await client.query("commit");

  const { rows } = await client.query(
    `select table_name from information_schema.tables where table_schema = 'public'`,
  );
  const present = new Set(rows.map((row) => row.table_name));
  let missing = 0;
  for (const table of tables) {
    const ok = present.has(table);
    if (!ok) missing += 1;
    console.log(`${ok ? "✓" : "✗"} ${table}`);
  }
  if (missing) {
    console.error(`\n${missing} table(s) declared by the schema are missing after apply.`);
    process.exit(1);
  }
  console.log(`\nSchema applied: ${tables.length} tables present.`);
} catch (error) {
  try {
    await client.query("rollback");
  } catch {}
  console.error("Migration failed:", error instanceof Error ? error.message : error);
  process.exit(1);
} finally {
  await client.end();
}
