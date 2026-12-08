/**
 * The meaning-based judge's guard (evals/semantic/judge.ts), offline.
 *
 *   npx tsx tests/semantic-guard-report.ts
 *
 * No model is called. These are the rules that hold whatever a model says:
 * it can only point at lines we built from the CV, a skills list or summary
 * never proves anything, a qualification is proved only by an education or
 * certificate line, and a verdict is only ever downgraded.
 */

import { parseCv } from "../src/lib/parsing/cv-parser";
import { guard, lineTable, routed, userPrompt, type EngineRow } from "../evals/semantic/judge";

let pass = 0;
let fail = 0;
const failures: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  if (ok) pass++;
  else {
    fail++;
    failures.push(detail ? `${name} — ${detail}` : name);
  }
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && detail ? `\n     ${detail}` : ""}`);
}

const cv = parseCv(
  `Priya Shah
Data Analyst

EXPERIENCE

Data Analyst, Fennick — Jan 2022 to Present
- Built 12 Power BI reports used every week by the sales directors.
- Modelled three years of sales data in Snowflake.

PROJECTS
- Churn model - a Kaggle competition entry in Python

SKILLS
SQL, Power BI, BigQuery, Python

EDUCATION
BSc Mathematics, University of Leeds, 2021

CERTIFICATIONS
Microsoft Certified: Power BI Data Analyst Associate
`,
  "priya.txt",
);
const table = lineTable(cv);
const byKind = (kind: string) => table.filter((line) => line.kind === kind);
const job = byKind("job")[0];
const skills = byKind("skills")[0];
const cert = byKind("certification")[0];
const education = byKind("education")[0];

/* The table is the CV, and only the CV. */
check("ids are unique", new Set(table.map((line) => line.id)).size === table.length);
check(
  "every role bullet is in the table word for word",
  cv.roles.every((role) => role.bullets.every((bullet) => table.some((line) => line.text === bullet))),
);
check("the skills list, education and certificates are in it, marked as such", Boolean(skills && education && cert));
check("the prompt carries the table and the requirement, nothing else of ours", userPrompt(table, [{ id: "R1", text: "SQL" }]).includes("[R1] SQL"));

/* Shown needs a role, a line in one, or a project. */
const shownByJob = guard({ verdict: "shown", lines: [job.id] }, table, "Experience building dashboards");
check("a role line can prove", shownByJob.verdict === "shown" && !shownByJob.downgraded);
check("what is shown is our line, not the model's words", shownByJob.lines[0]?.text === job.text);

const shownBySkills = guard({ verdict: "shown", lines: [skills.id] }, table, "Experience with BigQuery");
check("a skills list alone is never proof: shown → listed", shownBySkills.verdict === "listed" && shownBySkills.downgraded);

const shownByNothing = guard({ verdict: "shown", lines: ["J9.9", "made-up"] }, table, "Experience with Tableau");
check("a line that does not exist proves nothing: shown → absent", shownByNothing.verdict === "absent");
check("ids that do not exist are recorded", shownByNothing.invalidIds.length === 2);

const shownNoLines = guard({ verdict: "shown", lines: [] }, table, "Experience with Tableau");
check("shown with no line cited is absent", shownNoLines.verdict === "absent");

const bracketed = guard({ verdict: "shown", lines: [`[${job.id}]`] }, table, "Experience building dashboards");
check("an id written in brackets still resolves", bracketed.verdict === "shown");

/* Qualifications come from education and certificates — and nothing else does. */
const credential = guard({ verdict: "shown", lines: [cert.id] }, table, "Power BI certification");
check("a certificate line proves a certificate", credential.verdict === "shown");
const degree = guard({ verdict: "shown", lines: [education.id] }, table, "A degree in mathematics");
check("an education line proves a degree", degree.verdict === "shown");
const skillFromCert = guard({ verdict: "shown", lines: [cert.id] }, table, "Experience building dashboards");
check("a certificate does not prove hands-on experience", skillFromCert.verdict !== "shown");

/* Listed needs something named; absent is never upgraded. */
const listed = guard({ verdict: "listed", lines: [skills.id] }, table, "Experience with BigQuery");
check("listed with the skills line stays listed", listed.verdict === "listed");
const listedNothing = guard({ verdict: "listed", lines: [] }, table, "Experience with Looker");
check("listed with nothing cited is absent", listedNothing.verdict === "absent");
const absent = guard({ verdict: "absent", lines: [job.id] }, table, "Experience with Looker");
check("absent stays absent whatever it cites", absent.verdict === "absent" && absent.lines.length === 0);

/* Every line the guard returns is one of ours. */
const all = [shownByJob, shownBySkills, credential, degree, listed];
check("the guard never returns a line that is not in the table", all.every((g) => g.lines.every((line) => table.includes(line))));

/* The hybrids only ever ask about what the engine left unproven. */
const proven: EngineRow = { got: "shown", match: "strong", known: true };
const namedMissing: EngineRow = { got: "absent", match: "missing", known: true };
const phraseMissing: EngineRow = { got: "absent", match: "missing", known: false };
const listedRow: EngineRow = { got: "listed", match: "needs-evidence", known: true };
check("H1 and H2 never send a row the engine proved", !routed("H1", proven) && !routed("H2", proven));
check("H1 sends every row the engine did not prove", routed("H1", namedMissing) && routed("H1", phraseMissing) && routed("H1", listedRow));
check("H2 keeps a named skill the CV never mentions out of the call", !routed("H2", namedMissing));
check("H2 still sends unnamed phrases and listed skills", routed("H2", phraseMissing) && routed("H2", listedRow));
check("the engine alone sends nothing; the model alone sends everything", !routed("engine", namedMissing) && routed("model", proven));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) {
  console.log("\nFailures:\n  " + failures.join("\n  "));
  process.exit(1);
}
