/**
 * The analysis-quality suite: trust properties, across trades.
 *
 * `eval-report` holds invariants over the cross-product of its fixtures.
 * This one runs a single case per property, in the trades the other
 * fixtures under-represent (finance, consulting, marketing, operations,
 * product, engineering), and checks what a person reading the analysis must
 * be able to rely on:
 *
 *   - benefits never become requirements
 *   - a mandatory qualification the CV lacks is a gap, never a rewording job
 *   - a preferred qualification stays preferred
 *   - a skill only in the skills list reads "listed, not shown", never
 *     "not in your CV" and never "proven"
 *   - a senior candidate for a senior role is not marked down on seniority
 *   - no rewrite introduces a figure, a name, or an upgraded claim
 *   - an ad that contradicts itself on years says so
 *   - a requirement is read once
 *
 * Known limits are printed, not failed, so they stay visible until fixed.
 *
 * Run with `npm run test:quality`.
 */

import { parseCv } from "../src/lib/parsing/cv-parser";
import { parseJob } from "../src/lib/parsing/job-parser";
import { runAnalysis } from "../src/lib/analysis/run";
import { triage } from "../src/lib/analysis/triage";
import { rewriteIntroducesFacts } from "../src/lib/analysis/rewrite";
import type { AnalysisResult } from "../src/lib/types";
import { QUALITY_CASES } from "./fixtures/quality-cases";

let passed = 0;
const failures: string[] = [];
const known: string[] = [];

function check(name: string, ok: boolean, detail = "") {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

const row = (a: AnalysisResult, label: RegExp) => a.skillRows.find((r) => label.test(r.skill));

async function analyse(key: string): Promise<AnalysisResult> {
  const c = QUALITY_CASES.find((x) => x.key === key);
  if (!c) throw new Error(`no case ${key}`);
  return runAnalysis({
    id: c.key,
    userId: "quality",
    cv: parseCv(c.cv, `${c.key}.txt`),
    jobText: c.job,
    sourceUrl: null,
    useModel: false,
  });
}

const BENEFIT = /\b(healthcare|health insurance|bonus|holiday|pension|cycle-to-work|lunch|company car|hybrid working)\b/i;

async function main() {
  const all = await Promise.all(QUALITY_CASES.map((c) => analyse(c.key)));
  const by = Object.fromEntries(QUALITY_CASES.map((c, i) => [c.key, all[i]]));

  /*
   * ---- A listing pasted on a phone reads as it does on a desktop.
   *
   * Phones paste line breaks as U+2028/U+2029, spaces as no-break spaces,
   * invisible zero-width characters, or flatten the whole listing into one
   * paragraph. Each of these once cost requirements, and a short listing lost
   * all of them and was refused ("We couldn't find any requirements").
   */
  for (const c of QUALITY_CASES) {
    const typed = parseJob(c.job).requirements.map((r) => r.label).sort().join(" | ");
    const pastes: Record<string, string> = {
      "iOS line separators": c.job.replace(/\n/g, " "),
      "paragraph separators": c.job.replace(/\n\n/g, " ").replace(/\n/g, " "),
      "no-break and zero-width spaces": c.job.replace(/ /g, " ").replace(/\n/g, "​\n"),
      "flattened into one paragraph": c.job.replace(/\n+/g, " "),
    };
    for (const [how, text] of Object.entries(pastes)) {
      const got = parseJob(text).requirements.map((r) => r.label).sort().join(" | ");
      check(`${c.key}: pasted with ${how}, the same requirements are read`, got === typed, `got ${got}`);
    }
  }

  /* ---- Every case */
  for (const [key, a] of Object.entries(by)) {
    check(`${key}: score is a finite whole number`, Number.isInteger(a.score) && a.score >= 0 && a.score <= 100);
    const leaked = a.job.requirements.filter((r) => BENEFIT.test(r.label));
    check(`${key}: no benefit became a requirement`, !leaked.length, leaked.map((r) => r.label).join(", "));
    const canon = a.skillRows.map((r) => (r.canonical || r.skill).toLowerCase());
    check(`${key}: no requirement row is listed twice`, new Set(canon).size === canon.length);
    for (const s of a.cvSuggestions) {
      if (s.recommended === s.original) continue;
      check(`${key}: rewrite adds no new figure or name`, !rewriteIntroducesFacts(s.original, s.recommended), s.recommended);
      check(
        `${key}: "helped with" is never upgraded to "built and maintained"`,
        !/^built and maintained/i.test(s.recommended),
        s.recommended,
      );
      check(`${key}: a rewrite that needs a fact says which`, !s.needsInput || s.inputNeeded.length > 0);
    }
  }

  /* ---- Finance: a mandatory qualification the CV does not hold */
  {
    const a = by["finance-missing-qualification"];
    const t = triage(a);
    const qual = row(a, /ACCA|CIMA|CFA/);
    check("finance: the qualification is a requirement", qual?.importance === "required");
    check("finance: the qualification is not in the CV", qual?.match === "missing");
    check(
      "finance: a missing qualification is a gap, never something to reword",
      t.gaps.some((f) => /ACCA|CIMA|CFA/.test(f.title)) && !t.rewrites.some((f) => /ACCA|CIMA|CFA/.test(f.title)),
    );
    check("finance: SQL stays a nice-to-have", row(a, /^SQL$/)?.importance === "preferred");
    if (row(a, /^financial planning$/)?.match === "missing") {
      known.push("finance: a forecast model and a budget cycle are not yet read as financial planning");
    }
  }

  /* ---- Consulting: a preferred qualification stays preferred */
  {
    const a = by["consulting-nice-to-have"];
    check("consulting: the MBA is preferred, not required", row(a, /^MBA$/)?.importance === "preferred");
    if (row(a, /presenting recommendations/i)?.match === "missing") {
      known.push(
        "consulting: “presented recommendations to the operations director” is not yet read as presenting to senior stakeholders",
      );
    }
    if (!a.job.requirements.some((r) => /operations/i.test(r.label))) {
      known.push("consulting: “consulting, strategy or operations” loses its last option when parsed");
    }
  }

  /* ---- Marketing: listed, not shown */
  {
    const a = by["marketing-listed-not-shown"];
    const seo = row(a, /SEO/);
    const hub = row(a, /HubSpot/);
    check("marketing: SEO, only in the skills list, reads as listed-not-shown", seo?.match === "needs-evidence", seo?.match);
    check("marketing: HubSpot, only in the skills list, reads as listed-not-shown", hub?.match === "needs-evidence", hub?.match);
    check(
      "marketing: a listed skill is never reported as proven",
      ![seo, hub].some((r) => r?.match === "strong"),
    );
    if (row(a, /writing/i)?.match === "missing") {
      known.push("marketing: “wrote the event copy” and a listed “Copywriting” are not yet read as writing");
    }
  }

  /* ---- Operations: overlapping requirements */
  {
    const a = by["operations-overlapping"];
    const vm = row(a, /^Vendor management$/);
    check("operations: a listed skill is no longer reported as absent", vm?.match !== "missing", vm?.match);
    const team = a.cvSuggestions.find((s) => /team of fourteen/i.test(s.original));
    check(
      "operations: a bullet that already says “a team of fourteen” is not given a team-size blank",
      !team || team.recommended === team.original,
      team?.recommended,
    );
    if (row(a, /managing vendors/i) && vm) {
      known.push("operations: “Experience managing vendors” and “Vendor management” are still read as two requirements");
    }
  }

  /* ---- Product: transferable experience */
  {
    const a = by["product-transferable"];
    check(
      "product: roadmap prioritisation with engineering is recognised",
      row(a, /roadmap/i)?.match === "strong" || row(a, /roadmap/i)?.match === "partial",
    );
    if (row(a, /product requirements/i)?.match === "missing") {
      known.push("product: “wrote requirements documents … for engineering” is not yet read as writing product requirements");
    }
  }

  /* ---- Engineering: senior for senior, weak wording */
  {
    const a = by["engineering-senior-weak-wording"];
    const seniority = a.dimensions.find((d) => d.key === "seniority");
    check("engineering: a senior candidate is not marked down on seniority", (seniority?.score ?? 0) >= 70, String(seniority?.score));
    const worked = a.cvSuggestions.find((s) => /^worked on/i.test(s.original));
    check(
      "engineering: “worked on” asks for the person's own verb rather than supplying one",
      Boolean(worked && worked.needsInput && /\[[^\]]+\]/.test(worked.recommended.split(" ")[0] + worked.recommended)),
      worked?.recommended,
    );
  }

  /* ---- An ad that contradicts itself */
  {
    const a = by["conflicting-years"];
    check(
      "conflicting years: the reader is told the ad gives two figures",
      a.job.warnings.some((w) => /more than one figure for experience/.test(w)),
      a.job.warnings.join(" | "),
    );
  }

  console.log(`\nAnalysis quality: ${QUALITY_CASES.length} cases across ${new Set(QUALITY_CASES.map((c) => c.trade)).size} trades`);
  console.log("------------------------------------------------------------------------------");
  if (known.length) {
    console.log("Known limits (not failures — tracked until fixed):");
    for (const k of known) console.log(`  KNOWN  ${k}`);
  }
  for (const f of failures) console.log(`  FAIL   ${f}`);
  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
