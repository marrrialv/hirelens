/**
 * The journey (src/lib/journey.ts): progress, milestones, ideas for today and
 * the personal insight. Its whole promise is that it never claims what the
 * user has not done, so that is what these checks hold it to.
 *
 * Run with `npm run test:journey`.
 */

import { parseCv } from "../src/lib/parsing/cv-parser";
import { runAnalysis } from "../src/lib/analysis/run";
import { journeyFor } from "../src/lib/journey";
import type { AnalysisResult, Application, SimulationSession } from "../src/lib/types";
import { QUALITY_CASES } from "./fixtures/quality-cases";

let passed = 0;
const failures: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

const NOW = new Date("2026-11-16T12:00:00Z");
const YESTERDAY = "2026-11-15T09:00:00.000Z";
const TODAY = "2026-11-16T09:00:00.000Z";

async function analyse(index: number, createdAt: string): Promise<AnalysisResult> {
  const c = QUALITY_CASES[index];
  const result = await runAnalysis({
    id: `j-${index}-${createdAt}`,
    userId: "journey",
    cv: parseCv(c.cv, `${c.key}.txt`),
    jobText: c.job,
    sourceUrl: null,
    useModel: false,
  });
  return { ...result, createdAt };
}

async function main() {
  /* ---- An empty account claims nothing. */
  const empty = journeyFor({ analyses: [], applications: [], simulations: [], cvDocuments: [], waitingLeads: 0, now: NOW });
  check("empty: every count is zero", Object.values(empty.counts).every((n) => n === 0));
  check("empty: no milestone is reached", empty.milestones.every((m) => !m.achieved && m.achievedAt === null));
  check("empty: no idea is marked done", empty.missions.every((m) => !m.doneToday));
  check("empty: no insight from nothing", empty.insight === null);
  check("empty: the only idea is to check a job", empty.missions.length === 1 && empty.missions[0].key === "analyse-new");

  /* ---- One check yesterday. */
  const first = await analyse(0, YESTERDAY);
  const one = journeyFor({ analyses: [first], applications: [], simulations: [], cvDocuments: [], waitingLeads: 0, now: NOW });
  const reached = (j: typeof one, key: string) => j.milestones.find((m) => m.key === key);
  check("one check: counted", one.counts.analysed === 1);
  check("one check: first milestone reached, on the day it happened", reached(one, "first-check")?.achievedAt === YESTERDAY);
  check("one check: three-check milestone shows 1 of 3", reached(one, "evidence-detective")?.progress.done === 1 && !reached(one, "evidence-detective")?.achieved);
  check("one check: no insight from a single check", one.insight === null);
  check("one check yesterday: checking a job is not done today", one.missions.find((m) => m.key === "analyse-new")?.doneToday === false);
  check("one check: at most three ideas", one.missions.length <= 3);
  check("one check: ideas link to the user's own analysis", one.missions.filter((m) => m.key !== "analyse-new").every((m) => m.href.includes(first.id)));

  /* ---- A check today marks that idea done; nothing else. */
  const second = await analyse(1, TODAY);
  const two = journeyFor({ analyses: [first, second], applications: [], simulations: [], cvDocuments: [], waitingLeads: 0, now: NOW });
  check("check today: the idea is done", two.missions.find((m) => m.key === "analyse-new")?.doneToday === true);
  check("check today: improving a line is not done without a saved CV", two.missions.find((m) => m.key === "improve-bullet")?.doneToday !== true);
  check("two checks: an insight can appear, and only from shared requirements", two.insight === null || /checks/.test(two.insight));

  /* ---- A gap is closed only when a later check fully shows it. */
  const row = first.skillRows.find((r) => r.importance === "required" && r.match !== "strong");
  if (row) {
    const later: AnalysisResult = {
      ...first,
      id: "j-later",
      createdAt: TODAY,
      skillRows: first.skillRows.map((r) => (r.canonical === row.canonical ? { ...r, match: "strong" } : r)),
    };
    const closed = journeyFor({ analyses: [first, later], applications: [], simulations: [], cvDocuments: [], waitingLeads: 0, now: NOW });
    check("gap: shown later counts as closed", closed.counts.gapsClosed >= 1);
    check("gap: the milestone is dated to the later check", reached(closed, "gap-closer")?.achievedAt === TODAY);
    const reversed = journeyFor({ analyses: [later, { ...first, createdAt: "2026-11-16T10:00:00.000Z" }], applications: [], simulations: [], cvDocuments: [], waitingLeads: 0, now: NOW });
    check("gap: shown first and missed later is not a closed gap", reversed.counts.gapsClosed === 0);
  } else {
    failures.push("fixture has no short required row to close");
  }

  /* ---- Practice: answers, not visits. */
  const session = (turns: number, at: string): SimulationSession => ({
    id: `s-${turns}-${at}`,
    userId: "journey",
    analysisId: first.id,
    company: "Test",
    role: "Role",
    questionIds: [],
    turns: Array.from({ length: turns }, () => ({}) as SimulationSession["turns"][number]),
    startedAt: at,
    completedAt: at,
  });
  const opened = journeyFor({ analyses: [first], applications: [], simulations: [session(0, TODAY)], cvDocuments: [], waitingLeads: 0, now: NOW });
  check("practice: opening a session with no answer counts as nothing", opened.counts.practised === 0 && opened.counts.answers === 0);
  const practised = journeyFor({ analyses: [first], applications: [], simulations: [session(3, YESTERDAY), session(2, TODAY)], cvDocuments: [], waitingLeads: 0, now: NOW });
  check("practice: five answers reach Interview ready", reached(practised, "interview-ready")?.achieved === true);
  check("practice today: the idea is done", practised.missions.find((m) => m.key === "practise-question")?.doneToday === true);

  /* ---- Applications: drafts are not sent. */
  const app = (stage: Application["stage"], i: number): Application =>
    ({ id: `a${i}`, stage, company: "Co", role: "Role", appliedAt: YESTERDAY, updatedAt: YESTERDAY }) as Application;
  const board = journeyFor({
    analyses: [first],
    applications: [app("saved", 1), app("preparing", 2), app("applied", 3), app("interview", 4), app("rejected", 5)],
    simulations: [],
    cvDocuments: [],
    waitingLeads: 2,
    now: NOW,
  });
  check("applications: only sent ones count", board.counts.sent === 3);
  check("leads waiting: the idea points at them", board.missions.some((m) => m.key === "analyse-new" && m.href === "/inbox"));
  check("interviewing: practice is suggested", board.missions.some((m) => m.key === "practise-question"));

  console.log(`\nJourney: progress, milestones, ideas and insight`);
  console.log("------------------------------------------------");
  for (const f of failures) console.log(`  FAIL   ${f}`);
  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
