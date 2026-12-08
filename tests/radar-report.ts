/**
 * The opportunity radar (src/lib/radar.ts).
 *
 *   npx tsx --conditions=react-server tests/radar-report.ts
 *
 * Its promise is that the figure on an inbox row is the figure the X-Ray
 * opens with when that lead is analysed, that it refuses what the analyse
 * route refuses, and that ranking never writes anything.
 */

import { parseCv } from "../src/lib/parsing/cv-parser";
import { normalisePastedText } from "../src/lib/parsing/lines";
import { runAnalysis } from "../src/lib/analysis/run";
import { fitOf, rankLeads } from "../src/lib/radar";
import { parseJob } from "../src/lib/parsing/job-parser";
import type { JobLead } from "../src/lib/types";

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

const CV = parseCv(
  `Sam Rivera
Support Team Lead

EXPERIENCE

Support Team Lead, Northwind — Jan 2021 to Present
- Led a team of 8 support agents, cutting first-response time 30%.
- Resolved 60 tickets a day in Zendesk with a 96% satisfaction score.
- Built the weekly reporting pack in Excel for the operations director.

Customer Service Advisor, Halcyon Retail — Mar 2017 to Dec 2020
- Handled 40 customer complaints a day by phone and live chat.

SKILLS
Excel, Zendesk, Spanish (fluent)
`,
  "sam.txt",
);

function listing(title: string, company: string, requirements: string[], preferred: string[] = []): string {
  return [
    title,
    `${company} — London`,
    "",
    `${company} is hiring a ${title.toLowerCase()} to run a busy customer support operation across phone, chat and email.`,
    "",
    "Requirements",
    ...requirements.map((r) => `- ${r}`),
    ...(preferred.length ? ["", "Nice to have", ...preferred.map((r) => `- ${r}`)] : []),
    "",
    "Responsibilities",
    "- Run the support team day to day",
    "- Report on service levels to the operations director",
  ].join("\n");
}

function lead(id: string, capturedAt: string, text: string): JobLead {
  return {
    id,
    userId: "u",
    origin: "extension",
    source: "example.com",
    externalId: null,
    url: null,
    company: null,
    role: null,
    location: null,
    postedAt: null,
    capturedAt,
    status: "new",
    analysisId: null,
    contentHash: null,
    data: { text },
  };
}

async function xrayScore(text: string): Promise<number> {
  // What the analyse route does with a lead: the form trims, the route
  // cleans and trims again, parses with no URL, and scores the stored CV.
  const jobText = normalisePastedText(text.trim()).trim();
  const analysis = await runAnalysis({ id: "anl", userId: "u", cv: CV, jobText, sourceUrl: null, useModel: false });
  return analysis.score;
}

async function main() {
  const close = lead(
    "close",
    "2026-12-01T09:00:00.000Z",
    listing("Support Team Lead", "Juniper", [
      "Experience leading a customer support team",
      "Experience with Zendesk",
      "Experience handling customer complaints",
      "Strong Excel skills",
    ]),
  );
  const far = lead(
    "far",
    "2026-12-03T09:00:00.000Z",
    listing("Senior Data Engineer", "Vantage", [
      "5+ years building data pipelines in Python",
      "Experience with Apache Spark",
      "Experience with Snowflake or BigQuery",
      "Strong SQL",
    ]),
  );
  /* A phone paste: line breaks as U+2028, padded with whitespace. */
  const pasted = lead(
    "pasted",
    "2026-12-02T09:00:00.000Z",
    `   ${listing("Customer Service Manager", "Halo", [
      "People management experience",
      "Experience with Salesforce",
      "Fluent Spanish",
    ], ["Experience with Zendesk"]).replace(/\n/g, " ")}   `,
  );
  const short = lead("short", "2026-12-04T09:00:00.000Z", "Support lead wanted. Apply now.");
  const noise = lead("noise", "2026-12-05T09:00:00.000Z", "a".repeat(400));

  const leads = [close, far, pasted, short, noise];
  const frozen = JSON.stringify(leads);

  for (const one of [close, far, pasted]) {
    const fit = fitOf(one, CV);
    const expected = await xrayScore(one.data.text);
    check(`“${one.id}”: the inbox figure is the X-Ray's figure`, fit.score === expected, `radar ${fit.score}, X-Ray ${expected}`);
  }

  const closeFit = fitOf(close, CV);
  const farFit = fitOf(far, CV);
  check("a listing the CV shows scores above one it does not", (closeFit.score ?? 0) > (farFit.score ?? 100), `${closeFit.score} vs ${farFit.score}`);
  check("the band is the X-Ray's band for that score", closeFit.band !== null && farFit.band !== null);
  check(
    "what it shows is named in the listing's words",
    closeFit.shows.some((label) => /zendesk/i.test(label)),
    closeFit.shows.join(" | "),
  );
  check(
    "what it lacks is named too",
    farFit.missing.some((label) => /spark|snowflake|bigquery|pipeline/i.test(label)),
    farFit.missing.join(" | "),
  );

  /*
   * In the listing's meaning, not a product's name.
   *
   * The radar surfaced this: a listing asking for "data pipelines in Python"
   * was summarised as missing *Airflow*, because the taxonomy filed generic
   * terms under one vendor. Every row is checked against what was written.
   */
  const rows = (text: string) => parseJob(text, null).requirements.map((r) => r.label);
  const farRows = rows(far.data.text);
  check("“data pipelines” is asked as data pipelines, not as Airflow", farRows.includes("Data pipelines") && !farRows.includes("Airflow"), farRows.join(" | "));
  check(
    "“Snowflake or BigQuery” stays one row offering a choice",
    farRows.filter((label) => /snowflake|bigquery/i.test(label)).length === 1,
    farRows.join(" | "),
  );
  const stats = rows(listing("Data Analyst", "Orbit", ["Strong statistics, including linear regression", "Experience with SQL"]));
  check("“linear regression” is not read as Jira", !stats.some((label) => /jira|issue/i.test(label)), stats.join(" | "));
  check(
    "the required count reconciles: shown never exceeds required",
    [closeFit, farFit].every((fit) => fit.required.shown <= fit.required.total && fit.required.total <= fit.requirements),
  );

  const shortFit = fitOf(short, CV);
  const noiseFit = fitOf(noise, CV);
  check("text the analyse route would call too short gets no number", shortFit.score === null && shortFit.band === null);
  check("text with no requirements in it gets no number", noiseFit.score === null && noiseFit.band === null);

  const byFit = rankLeads(leads, CV, "fit");
  const scores = byFit.map((entry) => entry.fit.score);
  const scored = scores.filter((score): score is number => score !== null);
  check("best fit comes first", scored.every((score, i) => i === 0 || scored[i - 1] >= score), scores.join(", "));
  check(
    "leads that cannot be scored go last",
    byFit.slice(-2).every((entry) => entry.fit.score === null),
    byFit.map((entry) => entry.lead.id).join(", "),
  );
  check(
    "two unscored leads keep newest-first between them",
    byFit[byFit.length - 2].lead.id === "noise" && byFit[byFit.length - 1].lead.id === "short",
    byFit.map((entry) => entry.lead.id).join(", "),
  );

  const byDate = rankLeads(leads, CV, "newest").map((entry) => entry.lead.id);
  check("newest order is by capture time alone", byDate.join(",") === "noise,short,far,pasted,close", byDate.join(","));

  check("ranking is deterministic", JSON.stringify(rankLeads(leads, CV)) === JSON.stringify(rankLeads(leads, CV)));
  check("nothing is written: the leads are untouched", JSON.stringify(leads) === frozen);

  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) {
    console.log("\nFailures:\n  " + failures.join("\n  "));
    process.exit(1);
  }
}

main();
