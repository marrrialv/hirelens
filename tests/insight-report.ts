/**
 * Is every finding actually specific to this CV and this listing?
 *
 *   npx tsx tests/insight-report.ts            # scoreboard + failures
 *   npx tsx tests/insight-report.ts --show     # print every finding in full
 *
 * The existing specificity guard is a blocklist of thirteen phrases. That tests
 * for the *absence* of known-bad wording, which is a much weaker thing than the
 * *presence* of the eight facts a finding has to carry to be actionable:
 *
 *   1 WHAT      the problem, named as the requirement itself
 *   2 WHERE     the listing line that created it, quoted
 *   3 EVIDENCE  the CV line found — or an explicit statement that none was
 *   4 WHY       why it matters for THIS role, in the listing's own terms
 *   5 WEIGHT    how much it costs, as points against the score
 *   6 ACTION    what to do, naming the specific line or skill
 *   7 EFFORT    how long it takes
 *   8 UPSIDE    what it could realistically become
 *
 * A finding missing any of these is a horoscope with a number attached, and no
 * amount of phrase-banning catches that.
 *
 * Every fixture below pairs a real listing with a real CV, across industries
 * and seniorities, so a rule that works for backend engineering and fails for
 * nursing shows up here rather than in front of a user.
 */

import { parseJob } from "../src/lib/parsing/job-parser";
import { parseCv } from "../src/lib/parsing/cv-parser";
import { scoreApplication, buildImprovements } from "../src/lib/scoring/engine";
import { MATCH_LABEL } from "../src/lib/types";
import { LISTINGS } from "./fixtures/listings";
import { CVS } from "./fixtures/cvs";

const SHOW = process.argv.includes("--show");

interface Check {
  key: "WHAT" | "WHERE" | "EVIDENCE" | "WHY" | "WEIGHT" | "ACTION" | "EFFORT" | "UPSIDE";
  ok: boolean;
  detail: string;
}

const quoted = (text: string) => /[“"][^”"]{10,}[”"]/.test(text);

/** Grade one requirement row against the eight questions. */
function gradeRow(
  row: import("../src/lib/types").SkillMatchRow,
  improvement: import("../src/lib/types").Improvement | undefined,
): Check[] {
  const action = improvement?.action ?? row.advice ?? "";
  const strong = row.match === "strong";

  return [
    {
      key: "WHAT",
      ok: row.skill.trim().length > 1,
      detail: row.skill,
    },
    {
      key: "WHERE",
      ok: Boolean(row.requirement?.quote?.trim()) && Boolean(row.requirement?.locator?.trim()),
      detail: `${row.requirement?.locator ?? "—"}: ${(row.requirement?.quote ?? "").slice(0, 60)}`,
    },
    {
      key: "EVIDENCE",
      /*
       * Either a quoted CV line, or an explicit statement that none was found.
       *
       * The second half used to be the regex `/no evidence|not found|nothing
       * in your/i`, and the plain-language pass walked straight through it:
       * the engine now says "Not in your CV", which is an explicit statement
       * that none was found and matches none of those three phrases. So this
       * dimension read 15% while the product was in fact answering it on
       * every row — a test measuring the vocabulary of a sentence rather than
       * the fact it carries.
       *
       * Asserting against `MATCH_LABEL.missing` instead means the next
       * rewording moves the test with it, because the label and the product
       * are now the same string.
       */
      ok:
        row.candidateEvidence.length > 0 ||
        row.relatedEvidence.length > 0 ||
        (row.evidence + " " + row.assessment).includes(MATCH_LABEL.missing) ||
        /no evidence|not found|nothing in your|not shown in any role/i.test(
          row.evidence + " " + row.assessment,
        ),
      detail: row.candidateEvidence[0]?.quote.slice(0, 60) ?? row.evidence.slice(0, 60),
    },
    {
      key: "WHY",
      // A verdict in the product's own vocabulary, not a bare label.
      ok: row.assessment.trim().length > 3,
      detail: row.assessment,
    },
    {
      key: "WEIGHT",
      /*
       * A finding must say what it costs, not only what is recoverable.
       *
       * Strong rows cost nothing, correctly. Everything else has to carry a
       * non-zero figure somewhere: `pointsLost` is what it costs today,
       * `pointsAvailable` what rewriting could recover. Grading on the latter
       * alone reported every missing requirement as worth 0.
       */
      ok: strong || row.pointsLost > 0 || row.pointsAvailable > 0,
      detail: `costs ${row.pointsLost}, recoverable ${row.pointsAvailable}`,
    },
    {
      key: "ACTION",
      // Strong rows need no action. Everything else must name its own subject.
      ok: strong || (action.length > 25 && (quoted(action) || action.toLowerCase().includes(row.skill.toLowerCase().slice(0, 12)))),
      detail: action.slice(0, 70) || "(none)",
    },
    {
      key: "EFFORT",
      /*
       * Every row that has something to do says how long it takes. A missing
       * requirement is allowed to have no estimate, because the honest answer
       * is that it is not a writing task at all.
       */
      ok:
        strong ||
        row.match === "missing" ||
        typeof row.effortMinutes === "number" ||
        typeof improvement?.effortMinutes === "number",
      detail:
        row.effortMinutes !== null
          ? `${row.effortMinutes}m`
          : improvement
            ? `${improvement.effortMinutes}m (from plan)`
            : "(none — nothing to write)",
    },
    {
      key: "UPSIDE",
      ok: strong || row.strengthPotential >= row.strengthNow,
      detail: `${row.strengthNow} -> ${row.strengthPotential} of 10`,
    },
  ];
}

const tally: Record<string, { ok: number; total: number }> = {};
const failures: string[] = [];
let rowsGraded = 0;

for (const listing of LISTINGS) {
  const job = parseJob(listing.text, null);

  for (const cv of CVS) {
    const parsed = parseCv(cv.text, `${cv.key}.txt`);
    const breakdown = scoreApplication(job, parsed);
    const improvements = buildImprovements(job, parsed, breakdown);
    const byRequirement = new Map(
      improvements.filter((i) => i.requirement).map((i) => [i.requirement!, i]),
    );

    for (const row of breakdown.skillRows) {
      rowsGraded++;
      const checks = gradeRow(row, byRequirement.get(row.canonical));
      for (const check of checks) {
        tally[check.key] ??= { ok: 0, total: 0 };
        tally[check.key].total++;
        if (check.ok) tally[check.key].ok++;
        else if (failures.length < 400) {
          failures.push(
            `${listing.key} × ${cv.key} · ${row.skill} (${row.match}) — missing ${check.key}: ${check.detail}`,
          );
        }
      }

      if (SHOW) {
        console.log(`\n${listing.key} × ${cv.key} · ${row.skill} [${row.match}]`);
        for (const c of checks) console.log(`   ${c.ok ? "ok " : "GAP"} ${c.key.padEnd(9)} ${c.detail}`);
      }
    }
  }
}

console.log(`\nSPECIFICITY OF EVERY FINDING\n${"=".repeat(76)}`);
console.log(`${rowsGraded} requirement rows graded across ${LISTINGS.length} listings × ${CVS.length} CVs\n`);

const order = ["WHAT", "WHERE", "EVIDENCE", "WHY", "WEIGHT", "ACTION", "EFFORT", "UPSIDE"];
let worst = 100;
for (const key of order) {
  const t = tally[key];
  if (!t) continue;
  const pct = Math.round((t.ok / t.total) * 100);
  worst = Math.min(worst, pct);
  const bar = "█".repeat(Math.round(pct / 4)).padEnd(25, "·");
  console.log(`  ${key.padEnd(9)} ${bar} ${String(pct).padStart(3)}%   ${t.ok}/${t.total}`);
}

if (failures.length) {
  console.log(`\nFirst ${Math.min(20, failures.length)} of ${failures.length} gaps:`);
  for (const f of failures.slice(0, 20)) console.log(`  ${f}`);
}

console.log(`\n${"=".repeat(76)}`);
console.log(worst === 100 ? "Every finding answers all eight questions." : `Weakest dimension: ${worst}%`);
process.exit(worst === 100 ? 0 : 1);
