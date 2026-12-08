/**
 * What deleting things actually deletes.
 *
 *   npx tsx --conditions=react-server tests/privacy-report.ts
 *
 * The privacy policy promises that a CV can be removed on its own and that
 * deleting an account removes everything. These checks hold the code to it:
 * removing a CV leaves none of its text in the library, and account deletion
 * names every table that holds a user's rows — so a table added later cannot
 * quietly survive "Delete account".
 */

import fs from "node:fs";
import path from "node:path";
import { withoutDocument } from "../src/lib/cv-library";
import type { CvDocument, CvLibrary } from "../src/lib/types";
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

const doc = (id: string, text: string, extra: Partial<CvDocument> = {}) =>
  ({ id, name: id, text, sourceId: null, archived: false, ...extra }) as unknown as CvDocument;

console.log("\nREMOVING A CV\n" + "=".repeat(70));
{
  const library: CvLibrary = {
    mainId: "cv_main",
    documents: [
      doc("cv_main", "MAIN CV TEXT — Payments engineer"),
      doc("cv_tailored", "TAILORED TEXT", { sourceId: "cv_main" }),
      doc("cv_old", "OLD CV TEXT", { archived: true }),
    ],
  };

  const noMain = withoutDocument(library, "cv_main");
  check("removing the main CV removes its text", !JSON.stringify(noMain).includes("MAIN CV TEXT"));
  check("…and leaves no main CV pointing at nothing", noMain.mainId === null);
  check("…and keeps the other documents", noMain.documents.map((d) => d.id).join() === "cv_tailored,cv_old");
  check("…and a version tailored from it no longer names it", noMain.documents.every((d) => d.sourceId !== "cv_main"));

  const noOld = withoutDocument(library, "cv_old");
  check("deleting another CV removes its text", !JSON.stringify(noOld).includes("OLD CV TEXT"));
  check("…and leaves the main CV as it was", noOld.mainId === "cv_main" && noOld.documents.some((d) => d.id === "cv_main"));
  check("removing with no main CV changes nothing", withoutDocument(library, null) === library);
}

console.log("\nCODE PATHS\n" + "=".repeat(70));
{
  const read = (file: string) => fs.readFileSync(path.resolve(file), "utf8");
  const route = read("src/app/api/cv/route.ts");
  const remove = route.slice(route.indexOf("export async function DELETE"));
  check("\"Remove CV\" clears the library copy, not only the pointer", /cvLibrary:\s*withoutDocument\(/.test(remove) && /cv:\s*null/.test(remove));
  const actions = read("src/app/(app)/cv/actions.ts");
  const del = actions.slice(actions.indexOf("export async function deleteCvAction"));
  check("deleting a CV refuses the main CV and anything not archived", /library\.mainId === id \|\| !doc\.archived/.test(del));

  const schema = read("src/lib/db/schema.sql");
  const pg = read("src/lib/db/pg-backend.ts");
  const deletion = pg.slice(pg.indexOf("async deleteAccount"), pg.indexOf('client.query("commit")', pg.indexOf("async deleteAccount")));
  for (const table of SCHEMA_TABLES) {
    const body = schema.slice(schema.indexOf(`create table if not exists ${table}`));
    const block = body.slice(0, body.indexOf(");"));
    if (!/\buser_id\b/.test(block) && table !== "users") continue;
    const named = table === "users" ? /delete from users where id = \$1/.test(deletion) : new RegExp(`delete from ${table} where user_id = \\$1`).test(deletion);
    check(`deleting an account deletes from ${table}`, named);
  }
  const json = read("src/lib/db/json-backend.ts");
  const jsonDeletion = json.slice(json.indexOf("async deleteAccount"), json.indexOf("/* ---", json.indexOf("async deleteAccount")));
  for (const collection of ["users", "analyses", "applications", "simulations", "connections", "devices", "leads", "jobs", "searches", "calendar"]) {
    check(`the local store deletes ${collection} too`, new RegExp(`db\\.${collection} = `).test(jsonDeletion));
  }
  check("rate-limit rows carry no user id to delete (hashed keys, gone within the hour)", !/user_id/.test(schema.slice(schema.indexOf("create table if not exists rate_limits"), schema.indexOf("create index if not exists rate_limits_reset_idx"))));
}

console.log(`\n${"=".repeat(70)}\n${pass} passed, ${fail} failed`);
if (fail) {
  console.log("\nFailures:\n  " + failures.join("\n  "));
  process.exit(1);
}
