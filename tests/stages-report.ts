/**
 * The loading checklist against the pipeline it claims to describe.
 *
 *   npx tsx --conditions=react-server tests/stages-report.ts
 *
 * The bug this exists to prevent: for two releases the checklist was a
 * `setTimeout` chain. It named the real stages in the real order, so it looked
 * correct in review and in a screenshot, and it was wrong on every run — ticks
 * arrived on a fixed schedule that had nothing to do with the work. A fast
 * analysis showed steps still running after the answer had landed; a slow one
 * showed six green ticks and then sat there, having claimed the work was
 * finished while it was still being done.
 *
 * Nothing in a screenshot can catch that, so the invariants are here:
 *
 *   1. Every declared stage is emitted — no step is advertised and skipped.
 *   2. Every emitted stage is declared — no step reports under a name the UI
 *      cannot render.
 *   3. They arrive in the declared order, so "the next one is current" holds.
 *   4. No stage is emitted before the work it names has produced its result:
 *      each note is checked against the finished analysis.
 *   5. Nothing is emitted after the run returns.
 */

import { runAnalysis } from "../src/lib/analysis/run";
import { parseCv } from "../src/lib/parsing/cv-parser";
import { ANALYSIS_STAGES, type StageEvent } from "../src/lib/analysis/stages";
import { LISTINGS } from "./fixtures/listings";
import { CVS } from "./fixtures/cvs";

let passed = 0;
let failed = 0;

function check(label: string, condition: boolean, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

async function main() {
  console.log("\nSTAGE EVENTS");
  console.log("=".repeat(78));

  const declared = ANALYSIS_STAGES.map((stage) => stage.key);

  /* Several listing/CV pairs: a stage must not depend on a happy path. */
  const pairs = [
    { listing: "em-dash-header", cv: "backend-strong" },
    { listing: "title-led-header", cv: "backend-partial" },
    { listing: "genuinely-anonymous", cv: "sparse" },
    { listing: "pipe-header", cv: "nurse" },
  ];

  for (const pair of pairs) {
    const listing = LISTINGS.find((entry) => entry.key === pair.listing);
    const cvFixture = CVS.find((entry) => entry.key === pair.cv);
    if (!listing || !cvFixture) {
      check(`fixtures exist for ${pair.listing} × ${pair.cv}`, false);
      continue;
    }

    console.log(`\n${pair.listing} × ${pair.cv}`);
    console.log("-".repeat(78));

    const events: StageEvent[] = [];
    let returned = false;

    const analysis = await runAnalysis({
      id: `anl_stage_${pair.listing}`,
      userId: "usr_test",
      cv: parseCv(cvFixture.text, `${cvFixture.key}.txt`),
      jobText: listing.text,
      sourceUrl: null,
      // Deterministic: the model path is exercised by its own tests, and a
      // provider that is absent must not change which stages report.
      useModel: false,
      onStage: (event) => {
        if (returned) {
          check("no stage arrives after the run returns", false, event.key);
          return;
        }
        events.push(event);
      },
    });
    returned = true;

    for (const event of events) {
      console.log(`   ${event.key.padEnd(16)} ${event.note ?? ""}`);
    }

    const emitted = events.map((event) => event.key);

    check(
      "every declared stage was emitted",
      declared.every((key) => emitted.includes(key)),
      `missing ${declared.filter((key) => !emitted.includes(key)).join(", ")}`,
    );

    check(
      "every emitted stage is declared",
      emitted.every((key) => declared.includes(key)),
      `undeclared ${emitted.filter((key) => !declared.includes(key)).join(", ")}`,
    );

    check(
      "stages arrived in the declared order",
      emitted.join(">") === declared.join(">"),
      `got ${emitted.join(" > ")}`,
    );

    check("no stage reported twice", new Set(emitted).size === emitted.length);

    check(
      "every stage carried a finding",
      events.every((event) => Boolean(event.note && event.note.trim())),
    );

    /* ---- The notes must be the real results, not plausible sentences ---- */

    const note = (key: string) => events.find((event) => event.key === key)?.note ?? "";

    check(
      "the job note names the title that was parsed",
      note("job").includes(analysis.job.title),
      `note "${note("job")}" vs title "${analysis.job.title}"`,
    );

    check(
      "the job note counts the requirements that were parsed",
      note("job").includes(String(analysis.job.requirements.length)),
      `note "${note("job")}" vs ${analysis.job.requirements.length} requirements`,
    );

    const evidenced = analysis.skillRows.filter((row) => row.match !== "missing").length;
    check(
      "the match note counts the rows that were actually evidenced",
      note("match").startsWith(`${evidenced} of `),
      `note "${note("match")}" vs ${evidenced} evidenced`,
    );

    check(
      "the gaps note carries the score the run produced",
      note("gaps").includes(`${analysis.score}/100`),
      `note "${note("gaps")}" vs score ${analysis.score}`,
    );

    check(
      "the company note reflects whether research was found",
      analysis.company.hasDeepResearch
        ? note("company").includes(analysis.company.company)
        : note("company").includes("No profile on file"),
      `note "${note("company")}" vs hasDeepResearch=${analysis.company.hasDeepResearch}`,
    );

    check(
      "the questions note counts the questions that survived vetting",
      note("questions").startsWith(`${analysis.interview.questions.length} question`),
      `note "${note("questions")}" vs ${analysis.interview.questions.length} questions`,
    );

    check(
      "the recommendations note counts the improvements returned",
      note("recommendations").startsWith(`${analysis.improvements.length} change`),
      `note "${note("recommendations")}" vs ${analysis.improvements.length} improvements`,
    );
  }

  /* --------------------------------------------- The optional listener --- */

  console.log("\nWithout a listener");
  console.log("-".repeat(78));

  const listing = LISTINGS[0];
  const cvFixture = CVS[0];
  const withoutListener = await runAnalysis({
    id: "anl_stage_silent",
    userId: "usr_test",
    cv: parseCv(cvFixture.text, "cv.txt"),
    jobText: listing.text,
    sourceUrl: null,
    useModel: false,
  });
  check(
    "the pipeline runs unchanged with no listener attached",
    withoutListener.score >= 0 && withoutListener.skillRows.length > 0,
  );

  console.log(`\n${"=".repeat(78)}`);
  console.log(`${passed} passed, ${failed} failed`);
  if (failed === 0) {
    console.log("\nEvery tick the user sees is a step the server finished.");
  }
  process.exit(failed === 0 ? 0 : 1);
}

void main();
