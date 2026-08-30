/**
 * The next-action system, judged on whether it actually decides.
 *
 *   npx tsx --conditions=react-server tests/next-action-report.ts
 *
 * The failure this replaces is a row of equally-weighted buttons: "Improve my
 * CV" and "Prepare for interview" side by side on every analysis ever produced,
 * whether thirty points were recoverable or none. Two equal buttons is a
 * question, and a product that has just spent a screen telling someone what is
 * wrong should not end by asking them what they would like to do about it.
 *
 * So the assertions are about decisiveness and honesty:
 *
 *   1. Exactly one primary action, always — no state produces zero.
 *   2. Never more than two alternatives. A third is a menu, not advice.
 *   3. The recommendation changes when the state changes. A constant answer is
 *      a static button wearing a system.
 *   4. Every action carries a reason, and where the state supports a specific
 *      object the reason names it.
 *   5. No action points at a page that cannot help — the CV rewrite page is
 *      not the answer when nothing is recoverable.
 */

import {
  analysisAction,
  applicationAction,
  cvAction,
  dashboardAction,
  interviewDoneAction,
  interviewPrepAction,
  type NextAction,
} from "../src/lib/next-action";
import type {
  AnalysisResult,
  Application,
  SimulationSession,
  Stage,
} from "../src/lib/types";
import { STAGES } from "../src/lib/types";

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

/** Only the fields the recommender reads. */
function analysis(overrides: Partial<AnalysisResult> = {}): AnalysisResult {
  return {
    id: "anl_1",
    score: 62,
    job: { company: "Meridian Robotics", title: "Senior Backend Engineer" },
    improvements: [
      { title: "Add PostgreSQL to your Northwind role", delta: 8, effortMinutes: 15, requirement: "postgresql", dimension: "skills", evidence: [] },
      { title: "Quantify the migration bullet", delta: 4, effortMinutes: 10, requirement: "kafka", dimension: "skills", evidence: [] },
    ],
    interview: { questions: new Array(9).fill({}), questionsToAsk: [] },
    /*
     * `recoverableFor` summarises real findings, which are built by joining
     * improvements onto these rows by canonical. Empty rows means zero
     * recoverable, which silently changed what the dashboard recommended.
     */
    skillRows: [
      { canonical: "postgresql", skill: "PostgreSQL", importance: "required", match: "needs-evidence", weight: 1 },
      { canonical: "kafka", skill: "Kafka", importance: "required", match: "missing", weight: 1 },
    ],
    cvSuggestions: [],
    positioning: { percentile: 50 },
    ...overrides,
  } as unknown as AnalysisResult;
}

function application(stage: Stage, overrides: Partial<Application> = {}): Application {
  return {
    id: "app_1",
    analysisId: "anl_1",
    company: "Meridian Robotics",
    role: "Senior Backend Engineer",
    stage,
    nextAction: "Add PostgreSQL to your Northwind role",
    ...overrides,
  } as unknown as Application;
}

/** Every action, whatever produced it, must satisfy these. */
function assertShape(name: string, action: NextAction) {
  check(`${name}: has exactly one primary action`, Boolean(action.label && action.href));
  check(
    `${name}: no more than two alternatives`,
    action.alternatives.length <= 2,
    `${action.alternatives.length}`,
  );
  check(`${name}: says why`, action.because.trim().length > 12, action.because);
  check(
    `${name}: the primary is not repeated as an alternative`,
    action.alternatives.every((alt) => alt.href !== action.href),
  );
  check(
    `${name}: every destination is an in-app path`,
    [action.href, ...action.alternatives.map((a) => a.href)].every((href) =>
      href.startsWith("/"),
    ),
  );
}

function main() {
  console.log("\nNEXT ACTION");
  console.log("=".repeat(78));

  /* ------------------------------------------------------- Dashboard --- */

  console.log("\nDashboard, by account state");
  console.log("-".repeat(78));

  const noCv = dashboardAction({ cv: null, plan: "pro" as const }, [], []);
  const noAnalyses = dashboardAction({ cv: {} as never, plan: "pro" as const }, [], []);
  const recoverable = dashboardAction(
    { cv: {} as never, plan: "pro" as const },
    [analysis()],
    [application("saved")],
  );
  const interviewing = dashboardAction(
    { cv: {} as never, plan: "pro" as const },
    [analysis({ improvements: [] })],
    [application("interview")],
  );

  for (const [name, action] of [
    ["no CV", noCv],
    ["no analyses", noAnalyses],
    ["points recoverable", recoverable],
    ["at interview stage", interviewing],
  ] as const) {
    console.log(`   ${name.padEnd(20)} → ${action.label}`);
    console.log(`   ${" ".repeat(20)}   ${action.because}`);
    assertShape(`dashboard/${name}`, action);
  }

  check(
    "no CV is the blocking recommendation",
    /add your cv/i.test(noCv.label),
    noCv.label,
  );
  check(
    "a blocked account is offered no alternatives to be distracted by",
    noCv.alternatives.length === 0,
  );
  check(
    "the four dashboard states give four different answers",
    new Set([noCv.label, noAnalyses.label, recoverable.label, interviewing.label]).size === 4,
  );
  check(
    "the recoverable recommendation names the employer",
    recoverable.label.includes("Meridian Robotics") ||
      recoverable.because.includes("Meridian"),
    recoverable.label,
  );

  /* -------------------------------------------------------- Analysis --- */

  console.log("\nAfter an analysis");
  console.log("-".repeat(78));

  const withGaps = analysisAction(analysis());
  const noGaps = analysisAction(analysis({ improvements: [] }));

  console.log(`   gaps present   → ${withGaps.label}`);
  console.log(`                    ${withGaps.because}`);
  console.log(`   nothing to fix → ${noGaps.label}`);
  console.log(`                    ${noGaps.because}`);

  assertShape("analysis/with gaps", withGaps);
  assertShape("analysis/no gaps", noGaps);

  check(
    "the reason names the actual gap, its points and its effort",
    /PostgreSQL/.test(withGaps.because) &&
      /8 points/.test(withGaps.because) &&
      /minutes/.test(withGaps.because),
    withGaps.because,
  );

  /*
   * The important one. With nothing recoverable, sending someone to the CV
   * rewrite page is sending them somewhere that has nothing for them.
   */
  check(
    "with nothing recoverable it does not point at the CV rewrite page",
    !noGaps.href.endsWith("/cv"),
    noGaps.href,
  );
  check(
    "with nothing recoverable it says so rather than inventing work",
    /nothing here is recoverable|already evidences/i.test(noGaps.because),
    noGaps.because,
  );

  /* ------------------------------------------------------------- CV --- */

  console.log("\nAfter the CV rewrite");
  console.log("-".repeat(78));
  const afterCv = cvAction(analysis());
  console.log(`   → ${afterCv.label}: ${afterCv.because}`);
  assertShape("cv", afterCv);
  check(
    "it recommends re-running, and says why the old score is stale",
    /run the analysis again/i.test(afterCv.label) && /62/.test(afterCv.because),
    afterCv.because,
  );

  /* ------------------------------------------------------ Interview --- */

  console.log("\nInterview");
  console.log("-".repeat(78));

  const proPrep = interviewPrepAction(analysis(), true);
  const freePrep = interviewPrepAction(analysis(), false);
  console.log(`   pro  → ${proPrep.label}: ${proPrep.because}`);
  console.log(`   free → ${freePrep.label}: ${freePrep.because}`);

  assertShape("interview/pro", proPrep);
  assertShape("interview/free", freePrep);

  check(
    "the mock is offered with its cost, not as a bare verb",
    /\bfifteen|\b15\b/i.test(proPrep.because) && /9 questions/.test(proPrep.because),
    proPrep.because,
  );
  check(
    "a free user is not sent to a simulator they cannot run",
    !freePrep.href.startsWith("/interview/"),
    freePrep.href,
  );

  const session = { analysisId: "anl_1" } as unknown as SimulationSession;
  const withWeakest = interviewDoneAction(session, {
    question: "Walk me through a time you scaled an event streaming pipeline.",
    score: 34,
  });
  const noWeakest = interviewDoneAction(session, null);
  console.log(`   after → ${withWeakest.label}: ${withWeakest.because}`);
  assertShape("interview/done", withWeakest);
  assertShape("interview/done, nothing weak", noWeakest);
  check(
    "the weakest answer is quoted with its score",
    /event streaming/.test(withWeakest.because) && /34/.test(withWeakest.because),
    withWeakest.because,
  );

  /* ---------------------------------------------------- Applications --- */

  console.log("\nTracked applications, by stage");
  console.log("-".repeat(78));

  const perStage = STAGES.map((stage) => ({
    stage,
    action: applicationAction(application(stage), analysis()),
  }));

  for (const { stage, action } of perStage) {
    console.log(`   ${stage.padEnd(12)} → ${action.label}`);
    assertShape(`application/${stage}`, action);
  }

  check(
    "every stage produces a recommendation",
    perStage.every((entry) => Boolean(entry.action.label)),
  );
  check(
    "an unsent application is told to fix the CV, a live one is not",
    perStage.find((e) => e.stage === "saved")!.action.href.endsWith("/cv") &&
      !perStage.find((e) => e.stage === "interview")!.action.href.endsWith("/cv"),
  );
  check(
    "a rejected application points forward, not at itself",
    perStage.find((e) => e.stage === "rejected")!.action.href === "/analyze",
  );
  check(
    "stages do not all give the same answer",
    new Set(perStage.map((e) => e.action.label)).size >= 5,
    `${new Set(perStage.map((e) => e.action.label)).size} distinct`,
  );

  /* ------------------------------------------------ No paywalled leads --- */

  console.log("\nFree accounts");
  console.log("-".repeat(78));

  const freeDash = dashboardAction(
    { cv: {} as never, plan: "free" as const },
    [analysis()],
    [application("saved")],
  );
  const freeAnalysis = analysisAction(analysis(), false);
  console.log(`   dashboard → ${freeDash.label} (${freeDash.href})`);
  console.log(`   analysis  → ${freeAnalysis.label} (${freeAnalysis.href})`);

  /*
   * The CV rewrite page is Pro-gated. Walked through as a new free account,
   * both surfaces led there as their primary action — the product named the
   * fix, its value and its cost in minutes, then charged for the door.
   */
  check(
    "a free account is never led to the Pro-gated rewrite page",
    !freeDash.href.endsWith("/cv") && !freeAnalysis.href.endsWith("/cv"),
    `${freeDash.href} | ${freeAnalysis.href}`,
  );
  check(
    "the Pro route is still offered, and labelled as Pro",
    freeAnalysis.alternatives.some((a) => /Pro/.test(a.label) && a.href.endsWith("/cv")),
    freeAnalysis.alternatives.map((a) => a.label).join(" | "),
  );

  /* --------------------------------------------------- No cheerleading --- */

  const everyAction = [
    noCv, noAnalyses, recoverable, interviewing, withGaps, noGaps, afterCv,
    proPrep, freePrep, withWeakest, noWeakest, ...perStage.map((e) => e.action),
  ];

  const VAGUE = /\b(get started|dive in|let's go|explore|check it out|learn more|see more)\b/i;
  check(
    "no label is a vague verb",
    everyAction.every((action) => !VAGUE.test(action.label)),
    everyAction.find((a) => VAGUE.test(a.label))?.label ?? "",
  );

  console.log(`\n${"=".repeat(78)}`);
  console.log(`${passed} passed, ${failed} failed`);
  if (failed === 0) console.log("\nEvery stage answers 'what should I do now?' with one thing.");
  process.exit(failed === 0 ? 0 : 1);
}

main();
