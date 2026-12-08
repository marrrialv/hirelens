/**
 * The evaluation suite: invariants the analysis must hold on every input.
 *
 * `parse-report` and `match-report` check specific expectations on specific
 * fixtures. This runs the whole deterministic pipeline over the cross-product
 * of every CV and every listing — the ordinary ones and the hard cases — and
 * asserts the properties that must be true regardless of input:
 *
 *   - nothing the listing asks for is silently lost between parsing and the
 *     requirement rows the reader sees
 *   - benefits, boilerplate and process text never become requirements
 *   - every quoted line of evidence is verbatim from the document it cites
 *   - a skill the CV names in a dated role is never reported as "no evidence"
 *   - the headline score is exactly the weighted sum the appendix shows
 *   - nothing is listed twice
 *   - no output carries a "not stated" cost, an `undefined`, a NaN, or a
 *     generic phrase — and the specificity guard has nothing to remove
 *
 * Run with `npm run test:eval`. Exits non-zero on any violation and prints
 * every one, grouped by invariant, so a regression names its own cause.
 */

import { parseJob } from "../src/lib/parsing/job-parser";
import { parseCv } from "../src/lib/parsing/cv-parser";
import { runAnalysis } from "../src/lib/analysis/run";
import { findViolations } from "../src/lib/analysis/specificity";
import { bandFor } from "../src/lib/scoring/engine";
import type { AnalysisResult, ParsedCv, ParsedJob } from "../src/lib/types";
import { CVS } from "./fixtures/cvs";
import { LISTINGS } from "./fixtures/listings";
import { HARD_CVS, HARD_LISTINGS } from "./fixtures/hard-cases";

const listings = [...LISTINGS, ...HARD_LISTINGS];
const cvs = [...CVS, ...HARD_CVS];

const failures: { invariant: string; where: string; detail: string }[] = [];
function fail(invariant: string, where: string, detail: string) {
  failures.push({ invariant, where, detail });
}

/* Whitespace-insensitive containment: extraction and rendering both reflow. */
const squash = (s: string) => s.replace(/\s+/g, " ").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim().toLowerCase();
function contains(haystack: string, needle: string): boolean {
  return squash(haystack).includes(squash(needle));
}

/* Every string in a result, with its path, for the text-hygiene checks. */
function strings(value: unknown, path = "$"): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((v, i) => strings(v, `${path}[${i}]`));
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) => strings(v, `${path}.${k}`));
  }
  return [];
}

/* ------------------------------------------------------------ parsing --- */

function checkListing(fixture: (typeof listings)[number], job: ParsedJob) {
  const where = `listing:${fixture.key}`;

  const want = fixture.expectedCompany;
  if (want === null) {
    if (job.company !== "Unknown company") fail("company", where, `expected no employer, got "${job.company}"`);
    if (!job.warnings.some((w) => /company|employer/i.test(w))) {
      fail("company", where, "no employer found but no warning says so");
    }
  } else if (job.company.toLowerCase() !== want.toLowerCase()) {
    fail("company", where, `expected "${want}", got "${job.company}"`);
  }

  const labels = job.requirements.map((r) => r.label);
  for (const must of fixture.mustInclude) {
    if (!labels.some((l) => l.toLowerCase().includes(must.toLowerCase()))) {
      fail("requirements-kept", where, `"${must}" was not extracted (got: ${labels.join(" · ")})`);
    }
  }
  for (const not of fixture.mustExclude) {
    const hit = job.requirements.find(
      (r) => r.label.toLowerCase().includes(not.toLowerCase()) || contains(r.label, not),
    );
    if (hit) fail("benefits-not-requirements", where, `"${not}" became requirement "${hit.label}"`);
  }

  /* Duplicates in the parse itself. */
  const seen = new Map<string, string>();
  for (const r of job.requirements) {
    const key = r.alternativeCanonicals?.length ? r.alternativeCanonicals.join("|") : r.canonical;
    if (seen.has(key)) fail("no-duplicates", where, `requirement "${r.label}" duplicates "${seen.get(key)}"`);
    else seen.set(key, r.label);
  }
}

/* ----------------------------------------------------------- analysis --- */

function checkAnalysis(
  cvKey: string,
  listingKey: string,
  cvText: string,
  jobText: string,
  cv: ParsedCv,
  result: AnalysisResult,
) {
  const where = `${cvKey} × ${listingKey}`;
  const job = result.job;

  /* 1. Nothing the listing asked for is lost on the way to the rows. */
  const hard = job.requirements.filter((r) => r.kind === "hard");
  const rowKeys = new Set(result.skillRows.map((r) => r.canonical));
  for (const r of hard) {
    const options = r.alternativeCanonicals?.length ? r.alternativeCanonicals : [r.canonical];
    if (!options.some((c) => rowKeys.has(c)) && !result.skillRows.some((row) => row.skill === r.label)) {
      fail("requirements-kept", where, `hard requirement "${r.label}" (${r.importance}) has no row`);
    }
  }
  for (const row of result.skillRows) {
    if (!job.requirements.some((r) => r.label === row.skill || r.canonical === row.canonical || r.alternativeCanonicals?.includes(row.canonical))) {
      fail("no-invented-requirements", where, `row "${row.skill}" matches no parsed requirement`);
    }
  }

  /* 2. Importance survives: a required requirement is a required row. */
  for (const r of hard) {
    const row = result.skillRows.find((x) => x.skill === r.label);
    if (row && row.importance !== r.importance) {
      fail("importance-kept", where, `"${r.label}" parsed as ${r.importance} but row says ${row.importance}`);
    }
  }

  /* 3. Evidence is verbatim from the document it cites. */
  for (const row of result.skillRows) {
    if (!contains(jobText, row.requirement.quote)) {
      fail("verbatim-evidence", where, `row "${row.skill}" quotes a listing line not in the listing: "${row.requirement.quote}"`);
    }
    for (const ref of [...row.candidateEvidence, ...row.relatedEvidence]) {
      if (!contains(cvText, ref.quote)) {
        fail("verbatim-evidence", where, `row "${row.skill}" quotes a CV line not in the CV: "${ref.quote}"`);
      }
    }
  }
  for (const imp of result.improvements) {
    for (const ref of imp.evidence ?? []) {
      if (!contains(cvText, ref.quote) && !contains(jobText, ref.quote)) {
        fail("verbatim-evidence", where, `improvement "${imp.title}" quotes a line found in neither document: "${ref.quote}"`);
      }
    }
    if (imp.current && !contains(cvText, imp.current.quote)) {
      fail("verbatim-evidence", where, `improvement "${imp.title}" says the current line is "${imp.current.quote}", which is not in the CV`);
    }
  }
  for (const s of result.cvSuggestions) {
    if (!contains(cvText, s.original)) {
      fail("verbatim-evidence", where, `rewrite of "${s.original}" — original is not in the CV`);
    }
  }

  /* 4. A skill named inside a dated role is never "no evidence found". */
  const roleText = cv.roles.flatMap((r) => r.bullets ?? []).join("\n");
  for (const row of result.skillRows) {
    if (row.match !== "missing") continue;
    const label = row.skill.toLowerCase();
    if (label.length >= 3 && new RegExp(`\\b${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(roleText)) {
      fail("named-skill-not-missing", where, `"${row.skill}" appears verbatim in a role bullet but the row says "No evidence found"`);
    }
  }

  /* 5. The headline is the weighted sum of the dimensions, exactly. */
  const sum = Math.round(result.dimensions.reduce((t, d) => t + d.score * d.weight, 0));
  if (sum !== result.score) fail("score-explained", where, `score ${result.score} but dimensions sum to ${sum}`);
  if (result.band !== bandFor(result.score)) fail("score-explained", where, `band ${result.band} disagrees with score ${result.score}`);
  const weights = result.dimensions.reduce((t, d) => t + d.weight, 0);
  if (Math.abs(weights - 1) > 1e-6) fail("score-explained", where, `dimension weights sum to ${weights}`);
  for (const d of result.dimensions) {
    if (!(d.score >= 0 && d.score <= 100)) fail("score-explained", where, `${d.key} scored ${d.score}`);
    if (!d.rationale.trim()) fail("score-explained", where, `${d.key} has no rationale`);
  }
  if (!(result.positioning.percentile >= 1 && result.positioning.percentile <= 99)) {
    fail("score-explained", where, `percentile ${result.positioning.percentile}`);
  }

  /* 6. Nothing twice. */
  const dupe = (items: string[], what: string) => {
    const seen = new Set<string>();
    for (const item of items) {
      const k = squash(item);
      if (seen.has(k)) fail("no-duplicates", where, `${what} repeated: "${item}"`);
      seen.add(k);
    }
  };
  dupe(result.skillRows.map((r) => r.canonical), "requirement row");
  dupe(result.improvements.map((i) => i.title), "improvement");
  dupe(result.interview.questions.map((q) => q.question), "interview question");
  dupe(result.strengths, "strength");
  dupe(result.gaps, "gap");

  /* 7. A cost is stated for every hard requirement the CV does not fully meet. */
  for (const row of result.skillRows) {
    const req = job.requirements.find((r) => r.label === row.skill);
    if (req?.kind === "soft") continue;
    if (row.match !== "strong" && row.pointsLost <= 0 && row.pointsAvailable <= 0) {
      fail("cost-stated", where, `"${row.skill}" is ${row.match} but reports no cost and nothing recoverable`);
    }
    if (row.match === "strong" && row.pointsLost > 0) {
      fail("cost-stated", where, `"${row.skill}" is strong but still reports ${row.pointsLost} points lost`);
    }
  }

  /* 8. The specificity guard finds nothing to remove. */
  for (const v of findViolations({ improvements: result.improvements, skillRows: result.skillRows, questions: result.interview.questions })) {
    fail("specific", where, `[${v.kind}] "${v.subject}" ${v.reason}`);
  }

  /* 9. Text hygiene across every user-facing string. */
  for (const [path, text] of strings(result)) {
    if (path.endsWith(".raw") || path.includes("sourceUrl")) continue;
    if (/\b(undefined|NaN|null)\b|\[object Object\]/.test(text)) fail("text-hygiene", where, `${path}: "${text.slice(0, 80)}"`);
  }
  if (job.company !== "Unknown company" && /unknown company/i.test(result.summary)) {
    fail("text-hygiene", where, `summary says "Unknown company" for ${job.company}`);
  }
}

/* ------------------------------------------------------- named cases --- */

/**
 * The failures this product was known for, each pinned to a fixture so it
 * cannot come back quietly. These are *expectations about specific pairs*,
 * where the invariants above are properties of every pair.
 */
function checkNamed(results: Map<string, AnalysisResult>) {
  const get = (cv: string, listing: string) => results.get(`${cv}|${listing}`)!;
  // A row offering a choice ("Java or Kotlin") is the row for each option.
  const rowOf = (r: AnalysisResult, skill: string) =>
    r.skillRows.find((row) => row.skill.toLowerCase().split(" or ").includes(skill.toLowerCase()));

  /* A senior whose bullets name the stack verbatim is not "adjacent". */
  {
    const r = get("senior-verbatim", "long-listing");
    const where = "named: senior-verbatim × long-listing";
    for (const skill of ["AWS", "Kubernetes", "Terraform", "Java"]) {
      const row = rowOf(r, skill);
      if (!row) fail("senior-not-adjacent", where, `no row for ${skill}`);
      else if (row.match !== "strong") fail("senior-not-adjacent", where, `${skill} is "${row.match}", expected strong`);
    }
    /* "Strong Java or Kotlin, and comfort reading and writing Go" offers a choice. */
    if (r.skillRows.some((row) => row.skill === "Kotlin")) {
      fail("choice-kept", where, "Kotlin is its own row: a choice of Java or Kotlin was read as both");
    }
    const aws = rowOf(r, "AWS");
    if (!aws?.facets?.length) fail("facets", where, "AWS row carries no facets (EKS, IAM, VPC networking…)");
    for (const fragment of ["IAM", "VPC networking", "cost management", "modules", "cluster upgrades", "comfort reading"]) {
      if (rowOf(r, fragment)) fail("facets", where, `"${fragment}" is a requirement row of its own`);
    }
    const experience = r.dimensions.find((d) => d.key === "experience")!;
    if (experience.score < 84) fail("senior-not-adjacent", where, `experience scored ${experience.score} for 13 years against 7+`);
    if (r.score < 72) fail("senior-not-adjacent", where, `scored ${r.score}; a verbatim senior match should be at least competitive`);
    const industry = r.dimensions.find((d) => d.key === "industry")!;
    if (/security/i.test(industry.rationale)) fail("industry", where, `industry rationale says security: ${industry.rationale}`);
    if (/education/i.test(industry.rationale)) fail("industry", where, `a degree made "education" an industry: ${industry.rationale}`);
  }

  /* A career changer is not told they are competitive, and nothing is invented for them. */
  {
    const r = get("career-changer", "em-dash-header");
    const where = "named: career-changer × em-dash-header";
    if (!["stretch", "significant-gaps"].includes(r.band)) fail("career-changer", where, `band ${r.band}`);
    if (r.strengths.some((str) => /\b(Go|Kubernetes|PostgreSQL|Rust)\b/.test(str))) {
      fail("career-changer", where, `a strength claims a skill the CV does not have: ${r.strengths.join(" | ")}`);
    }
  }

  /* A summary claiming ten years does not override three years of dated roles. */
  {
    const r = get("contradictory", "required-vs-preferred");
    const where = "named: contradictory × required-vs-preferred";
    if (r.cvSnapshot.totalYears > 5) fail("dated-roles-win", where, `totalYears ${r.cvSnapshot.totalYears} — the summary's "10 years" was believed`);
    const experience = r.dimensions.find((d) => d.key === "experience")!;
    if (/\b10 years\b/.test(experience.rationale)) fail("dated-roles-win", where, experience.rationale);
  }

  /* Required and preferred keep their importance. */
  {
    const r = get("backend-strong", "required-vs-preferred");
    const where = "named: required-vs-preferred";
    for (const skill of ["Python", "Spark", "Airflow"]) {
      const row = rowOf(r, skill);
      if (row?.importance !== "required") fail("importance-kept", where, `${skill} is ${row?.importance ?? "absent"}`);
    }
    for (const skill of ["dbt", "Terraform"]) {
      const row = rowOf(r, skill);
      if (row && row.importance !== "preferred") fail("importance-kept", where, `${skill} is ${row.importance}`);
    }
  }

  /* A prose opening line is not the title, and no requirements means no measured score. */
  {
    const r = get("backend-strong", "ambiguous-prose");
    const where = "named: ambiguous-prose";
    if (/looking for|!/.test(r.job.title)) fail("title", where, `title is a sentence: "${r.job.title}"`);
    if (/this Role role/i.test(r.summary)) fail("title", where, r.summary);
    const skills = r.dimensions.find((d) => d.key === "skills")!;
    if (skills.assessed) fail("no-fabricated-score", where, "skills reported as assessed with zero requirements");
    if (!r.job.warnings.length) fail("no-fabricated-score", where, "no warning that the listing had no requirements section");
  }

  /* A CV the parser cannot date is "could not determine", never "0 years". */
  {
    const r = get("malformed", "long-listing");
    const where = "named: malformed × long-listing";
    const experience = r.dimensions.find((d) => d.key === "experience")!;
    if (experience.assessed) fail("no-fabricated-score", where, `experience assessed from an unparseable CV: ${experience.rationale}`);
    if (/\b0 years\b/.test(experience.rationale)) fail("no-fabricated-score", where, experience.rationale);
  }

  /* British spelling: "data modelling" is met by "built … data models". */
  {
    const r = get("backend-strong", "em-dash-header");
    const row = rowOf(r, "data modelling");
    if (row && row.match === "missing") fail("stemming", "named: backend-strong × em-dash-header", "\"data modelling\" is missing for a CV that built data models");
  }

  /* Benefits never score; the employer-less listing says so. */
  {
    const r = get("backend-strong", "benefits-heavy");
    const where = "named: benefits-heavy";
    if (r.skillRows.some((row) => /holiday|healthcare|pension|equity|budget|macbook/i.test(row.skill))) {
      fail("benefits-not-requirements", where, r.skillRows.map((row) => row.skill).join(" · "));
    }
    const anon = get("backend-strong", "genuinely-no-company");
    if (anon.job.company !== "Unknown company") fail("company", "named: genuinely-no-company", anon.job.company);
    if (!anon.job.warnings.some((w) => /company|employer/i.test(w))) fail("company", "named: genuinely-no-company", "no warning");
  }
}

/* --------------------------------------------------------------- main --- */

async function main() {
  const t0 = performance.now();
  const parsedJobs = new Map<string, ParsedJob>();
  for (const fixture of listings) {
    const job = parseJob(fixture.text, null);
    parsedJobs.set(fixture.key, job);
    checkListing(fixture, job);
  }

  let runs = 0;
  const results = new Map<string, AnalysisResult>();
  for (const cvFixture of cvs) {
    const cv = parseCv(cvFixture.text, `${cvFixture.key}.txt`);
    for (const listing of listings) {
      runs++;
      let result: AnalysisResult;
      try {
        result = await runAnalysis({
          id: `eval-${cvFixture.key}-${listing.key}`,
          userId: "eval",
          cv,
          jobText: listing.text,
          sourceUrl: null,
          useModel: false,
        });
      } catch (error) {
        fail("no-crash", `${cvFixture.key} × ${listing.key}`, error instanceof Error ? error.message : String(error));
        continue;
      }
      results.set(`${cvFixture.key}|${listing.key}`, result);
      checkAnalysis(cvFixture.key, listing.key, cvFixture.text, listing.text, cv, result);
    }
  }
  checkNamed(results);

  const ms = Math.round(performance.now() - t0);
  const byInvariant = new Map<string, typeof failures>();
  for (const f of failures) byInvariant.set(f.invariant, [...(byInvariant.get(f.invariant) ?? []), f]);

  console.log(`\nEVALUATION — ${listings.length} listings × ${cvs.length} CVs = ${runs} analyses in ${ms}ms\n`);
  if (!failures.length) {
    console.log("All invariants hold.");
    return;
  }
  for (const [invariant, items] of [...byInvariant.entries()].sort((a, b) => b[1].length - a[1].length)) {
    console.log(`✗ ${invariant} — ${items.length}`);
    for (const item of items.slice(0, 12)) console.log(`    ${item.where}: ${item.detail}`);
    if (items.length > 12) console.log(`    … and ${items.length - 12} more`);
  }
  console.log(`\n${failures.length} violation(s).`);
  process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
