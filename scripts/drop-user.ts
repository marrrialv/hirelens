/**
 * Remove a throwaway account, and everything it owns, from the local
 * JSON database.
 *
 *   npx tsx scripts/drop-user.ts someone@example.test [--dry]
 *
 * ## Why this exists
 *
 * Walking the product as a new user means *being* a new user, and every
 * one of those walks leaves an account behind. By 2026-11-07 the local
 * database held `audit.tester@example.com` from some earlier session
 * nobody remembered, sitting in the same file as two real accounts. Test
 * accounts that accumulate are how a demo ends up showing a stranger's
 * data — the sibling of the problem `reseed-demo.ts` cleans up.
 *
 * It refuses to touch the demo account, which has its own script, and it
 * prints what it will delete before deleting it.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { DEMO_EMAIL } from "../src/lib/demo/seed";

const FILE = path.join(process.cwd(), ".data", "hirelens.json");
const DRY = process.argv.includes("--dry");
const EMAIL = process.argv.slice(2).find((a) => !a.startsWith("--"));

/** Every collection in the file that is keyed by user. */
const OWNED = [
  "analyses",
  "applications",
  "simulations",
  "connections",
  "devices",
  "leads",
  "jobs",
  "searches",
  "calendar",
] as const;

type Row = { id?: string; email?: string; userId?: string };
type Db = Record<string, unknown> & { users?: Row[] };

const rows = (v: unknown): Row[] => (Array.isArray(v) ? (v as Row[]) : []);

async function main() {
  if (!EMAIL) {
    console.error("Usage: npx tsx scripts/drop-user.ts <email> [--dry]");
    process.exit(1);
  }
  if (EMAIL.toLowerCase() === DEMO_EMAIL.toLowerCase()) {
    console.error(`Refusing to delete the demo account. Use scripts/reseed-demo.ts instead.`);
    process.exit(1);
  }

  const db = JSON.parse(await fs.readFile(FILE, "utf8")) as Db;
  const user = rows(db.users).find((u) => (u.email || "").toLowerCase() === EMAIL.toLowerCase());
  if (!user) {
    console.log(`No account for ${EMAIL}. Nothing to do.`);
    console.log("Accounts present: " + rows(db.users).map((u) => u.email).join(", "));
    return;
  }

  console.log(`${EMAIL}  (${user.id})`);
  let removed = 0;
  for (const key of OWNED) {
    const kept = rows(db[key]).filter((r) => r.userId !== user.id);
    const n = rows(db[key]).length - kept.length;
    if (n) console.log(`  ${key.padEnd(13)} -${n}`);
    removed += n;
    db[key] = kept;
  }
  db.users = rows(db.users).filter((u) => u.id !== user.id);

  if (DRY) {
    console.log(`\nDry run. Would remove the account and ${removed} owned row(s).`);
    return;
  }

  /* Write-then-rename, the same way the backend does. */
  const tmp = `${FILE}.drop.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, FILE);
  console.log(`\nRemoved the account and ${removed} owned row(s).`);
  console.log("Remaining: " + rows(db.users).map((u) => u.email).join(", "));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
