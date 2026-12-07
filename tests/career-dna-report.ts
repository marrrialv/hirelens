/**
 * Career DNA (src/lib/career-dna.ts): what a career shows, across job checks.
 *
 *   npx tsx --conditions=react-server tests/career-dna-report.ts
 *
 * Held to the X-Ray's own rules: every quoted line is verbatim from the CV,
 * nothing named only in a skills list is called proven, and the demand counts
 * add up — the same requirement asked in different words is one requirement.
 */

import { parseCv } from "../src/lib/parsing/cv-parser";
import { runAnalysis } from "../src/lib/analysis/run";
import { careerDnaFrom } from "../src/lib/career-dna";
import type { AnalysisResult } from "../src/lib/types";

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

const CV = `Sam Rivera
Support Team Lead

EXPERIENCE

Support Team Lead, Northwind — Jan 2021 to Present
- Led a team of 8 support agents, cutting first-response time 30%.
- Resolved 60 tickets a day in Freshdesk with a 96% satisfaction score, and
  moved the team's reporting from Excel to SQL dashboards in Metabase.
- Rebuilt the onboarding guide used by 120 new customers a month.

Customer Service Advisor, Halcyon Retail — Mar 2017 to Dec 2020
- Handled 40 customer complaints a day by phone and live chat.
- Trained 5 new starters on the returns process.

PROJECTS
- ticketbot - a Slack bot that triages incoming support tickets, written in Python

SKILLS
Excel, Zendesk, Spanish (fluent), SQL, Python

CERTIFICATIONS
First Aid at Work, St John Ambulance, 2025
`;

function listing(title: string, company: string, requirements: string[]): string {
  return [title, `${company} — Remote`, "", "Requirements", ...requirements.map((r) => `- ${r}`), "", "Responsibilities", "- Run the support team day to day"].join("\n");
}

async function main() {
  const cv = parseCv(CV, "sam.txt");

  /* ------------------------------------------------ with no job checked --- */
  const empty = careerDnaFrom(cv, []);
  check("with no job checked, nothing is claimed about demand", empty.demand.checked === 0 && !empty.demand.gaps.length && !empty.demand.strengths.length);

  /* ------------------------------------------------------- capabilities --- */
  const raw = CV.replace(/\s+/g, " ").toLowerCase();
  const allQuotes = [...empty.proven, ...empty.listed, ...empty.credentials].flatMap((c) => c.proof.map((p) => p.quote));
  const invented = allQuotes.filter((quote) => !raw.includes(quote.replace(/\s+/g, " ").toLowerCase()));
  check("every quoted line is verbatim from the CV", invented.length === 0, invented.join(" | "));

  const team = empty.proven.find((c) => c.key === "concept:team-management");
  check("“led a team of 8” is read as managing a team, proven", Boolean(team), empty.proven.map((c) => c.label).join(", "));
  check("managing a team is marked current", team?.current === true);

  const ticketing = empty.proven.find((c) => c.key === "concept:ticketing");
  check("Freshdesk tickets are read as help desk ticketing, proven", Boolean(ticketing));

  const sql = [...empty.proven, ...empty.listed].find((c) => /sql/i.test(c.label));
  check("SQL, named in a bullet that wraps onto a second line, is proven by that bullet", sql?.state === "proven" && /Freshdesk/.test(sql.proof[0]?.quote ?? ""), sql ? `${sql.label}: ${sql.state} · ${sql.proof[0]?.quote}` : "not found");
  const spanish = [...empty.proven, ...empty.listed].find((c) => /spanish/i.test(c.label));
  check("nothing only in the skills list is ever called proven", !spanish || spanish.state !== "proven");

  const firstAid = empty.credentials.find((c) => /first aid/i.test(c.label));
  check("a certificate under Certifications is a held credential", Boolean(firstAid), empty.credentials.map((c) => c.label).join(", "));
  check("credentials are never listed as capabilities a role proves", empty.proven.every((c) => c.kind !== "credential"));

  const order = empty.proven;
  const firstPast = order.findIndex((c) => !c.current);
  const lastCurrent = order.map((c) => c.current).lastIndexOf(true);
  check("current capabilities come before past ones", firstPast === -1 || lastCurrent < firstPast);

  const complaints = empty.proven.find((c) => c.proof.some((p) => /complaints/i.test(p.quote)));
  check(
    "a capability shown only in a past role carries the year it was last shown",
    !complaints || complaints.current || complaints.lastYear === 2020,
    complaints ? `${complaints.label}: ${complaints.lastYear}` : "",
  );

  /* ------------------------------------------------------- achievements --- */
  check("measured lines are kept as achievements", empty.achievements.some((a) => /30%/.test(a.quote)));
  check("no achievement is a bare date", empty.achievements.every((a) => !/^(\w+\s)?(19|20)\d{2}$/.test(a.quote)));
  check("achievements are verbatim", empty.achievements.every((a) => raw.includes(a.quote.replace(/\s+/g, " ").toLowerCase())));

  /* --------------------------------------------------------------- demand --- */
  const older: AnalysisResult = {
    ...(await runAnalysis({
      id: "a1",
      userId: "u",
      cv,
      jobText: listing("Support Manager", "Juniper", [
        "Experience managing a team",
        "Experience using Zendesk or a similar ticketing system",
        "Experience with Salesforce",
        "Experience with Python",
      ]),
      sourceUrl: null,
      useModel: false,
    })),
    createdAt: "2026-11-01T10:00:00.000Z",
  };
  const newer: AnalysisResult = {
    ...(await runAnalysis({
      id: "a2",
      userId: "u",
      cv,
      jobText: listing("Head of Support", "Vantage", [
        "People management experience",
        "Experience with Salesforce",
        "Fluent Spanish",
      ]),
      sourceUrl: null,
      useModel: false,
    })),
    createdAt: "2026-12-01T10:00:00.000Z",
  };
  const dna = careerDnaFrom(cv, [older, newer]);

  check("both checked listings are counted", dna.demand.checked === 2);
  const teamDemand = dna.demand.strengths.find((row) => row.key === "concept:team-management");
  check(
    "“managing a team” and “people management” are one requirement asked twice",
    teamDemand?.asked === 2,
    teamDemand ? `asked ${teamDemand.asked}` : dna.demand.strengths.map((r) => `${r.label}×${r.asked}`).join(", "),
  );
  const salesforce = dna.demand.gaps.find((row) => /salesforce/i.test(row.label));
  check("Salesforce, asked twice and not on the CV, is a recurring gap", salesforce?.asked === 2, dna.demand.gaps.map((r) => `${r.label}×${r.asked}`).join(", "));
  check("a recurring gap links to the most recent listing that asked", salesforce?.analysisId === "a2");
  const spanishFix = dna.demand.quickFixes.find((row) => /spanish/i.test(row.label));
  check("Spanish, listed but shown in no role, is a quick fix", Boolean(spanishFix), dna.demand.quickFixes.map((r) => r.label).join(", "));
  const counted = [...dna.demand.strengths, ...dna.demand.gaps, ...dna.demand.quickFixes];
  const python = dna.proven.find((c) => /python/i.test(c.label));
  check("a skill shown only in a project is proven, as the X-Ray counts it", python?.proof[0]?.where.startsWith("Project") === true, python ? `${python.label} · ${python.proof[0]?.where}` : dna.listed.map((c) => c.label).join(", "));
  const pythonDemand = [...dna.demand.strengths, ...dna.demand.gaps, ...dna.demand.quickFixes].find((r) => /python/i.test(r.label));
  check("Career DNA and the X-Ray agree on it", pythonDemand ? dna.demand.strengths.includes(pythonDemand) && !dna.listed.some((c) => /python/i.test(c.label)) : false, pythonDemand ? `X-Ray: ${pythonDemand.latest}` : "not asked");
  check("no requirement is counted in two groups", new Set(counted.map((r) => r.key)).size === counted.length);
  check("asked counts never exceed the listings checked", counted.every((r) => r.asked <= dna.demand.checked && r.required <= r.asked));

  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) {
    console.log("\nFailures:\n  " + failures.join("\n  "));
    process.exit(1);
  }
}

main();
