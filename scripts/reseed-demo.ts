/**
 * Put the demo account back the way `src/lib/demo/seed.ts` describes it.
 *
 *   npx tsx --conditions=react-server scripts/reseed-demo.ts [--dry]
 *
 * ## Why this exists
 *
 * The JSON backend only seeds when `.data/hirelens.json` is *missing*, so the
 * demo account is seeded once and then lived in. Every end-to-end run, every
 * manual walk-through and every "let me just check this listing" writes into
 * it, and none of that is ever cleaned up. By 2026-11-07 the account the
 * product is demonstrated with held fifteen applications, ten of which were
 * the same Spotify job at ten different scores, and two of which had no
 * employer name at all. The compare screen offered the same job twice and put
 * two identical panels side by side; the applications list was a column of
 * repeated rows.
 *
 * That is not a styling problem and it cannot be fixed by styling. A screen
 * showing the same thing ten times looks machine-generated because it *is*
 * machine-generated, and no amount of spacing rescues it.
 *
 * ## Why it does not just delete the file
 *
 * Deleting `.data/hirelens.json` would reseed — and take every real account on
 * the machine with it. This replaces only the rows belonging to the demo user
 * and leaves everyone else's untouched, which is the difference between a
 * maintenance script and an accident.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { buildDemoDatabase, DEMO_USER_ID } from "../src/lib/demo/seed";

const FILE = path.join(process.cwd(), ".data", "hirelens.json");
const DRY = process.argv.includes("--dry");

/**
 * The collections the seed actually describes, and nothing else.
 *
 * `devices`, `leads`, `connections`, `jobs`, `searches` and `calendar` are
 * also keyed by user, and the seed produces none of them — so clearing them
 * too would empty the inbox and the connected-devices screen in the name of
 * fixing a duplicate job. Those collections are not where the duplication
 * is. Narrow is the point: this script removes the rows that were polluted
 * and leaves everything it was not asked about alone.
 */
const OWNED = ["analyses", "applications", "simulations"] as const;

type Row = { id?: string; userId?: string };
type Db = Record<string, unknown> & { users?: Row[] };

function mine(rows: unknown): Row[] {
  return Array.isArray(rows) ? (rows as Row[]) : [];
}

async function main() {
  const raw = await fs.readFile(FILE, "utf8");
  const db = JSON.parse(raw) as Db;
  const fresh = (await buildDemoDatabase()) as unknown as Db;

  const before: Record<string, number> = {};
  const after: Record<string, number> = {};

  /* The user record itself: replaced, not merged, so a changed CV or plan in
     the seed actually lands. */
  const others = mine(db.users).filter((u) => u.id !== DEMO_USER_ID);
  before.users = mine(db.users).length - others.length;
  db.users = [...mine(fresh.users), ...others];
  after.users = mine(fresh.users).length;

  for (const key of OWNED) {
    const kept = mine(db[key]).filter((r) => r.userId !== DEMO_USER_ID);
    before[key] = mine(db[key]).length - kept.length;
    const seeded = mine(fresh[key]);
    db[key] = [...seeded, ...kept];
    after[key] = seeded.length;
  }

  const changed = Object.keys(after).filter((k) => before[k] !== after[k]);
  for (const k of [...new Set([...Object.keys(before), ...Object.keys(after)])]) {
    const mark = before[k] === after[k] ? "  " : "→ ";
    console.log(`  ${mark}${k.padEnd(14)} ${String(before[k] ?? 0).padStart(3)} → ${String(after[k] ?? 0).padStart(3)}`);
  }

  if (DRY) {
    console.log(`\nDry run. ${changed.length} collection(s) would change; nothing written.`);
    return;
  }

  /* Write-then-rename, the same way the backend does, so an interrupted run
     cannot leave a half-written database behind. */
  const tmp = `${FILE}.reseed.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, FILE);

  const kept = mine(db.users).length - 1;
  console.log(`\nDemo account reset. ${kept} other account${kept === 1 ? "" : "s"} left untouched.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
