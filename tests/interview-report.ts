/**
 * The interview coach, judged on whether it is coaching.
 *
 *   npx tsx --conditions=react-server tests/interview-report.ts
 *
 * The failure this exists to catch is not a wrong score — it is *generic*
 * feedback. The previous evaluator keyed template sentences off score
 * thresholds, so two completely different answers that both scored 58 received
 * the same paragraph, word for word. Every line was true and none of it was
 * about the candidate.
 *
 * So the assertions are mostly about attribution:
 *
 *   1. Feedback quotes the answer. A line that could be pasted under any
 *      answer is a failure even when it is correct.
 *   2. Different answers get different feedback.
 *   3. Relevance is real: a fluent answer to a different question loses.
 *   4. The suggested rewrite invents nothing — every non-placeholder line is a
 *      substring of what the candidate actually said.
 *   5. Drills name something from the answer.
 */

import { evaluateAnswer, pickFollowUp } from "../src/lib/interview/evaluate";
import { buildDebrief } from "../src/lib/interview/debrief";
import type { InterviewQuestion, SimulationSession } from "../src/lib/types";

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

const QUESTION: InterviewQuestion = {
  id: "q_kafka",
  category: "technical",
  question:
    "Walk me through a time you scaled an event streaming pipeline. What were the hard parts?",
  relevance: "high",
  relevanceScore: 96,
  why: "“Event streaming with Kafka or NATS” is named as a required skill in this listing.",
  yourEvidence:
    "Designed an event-driven reconciliation pipeline on Kafka handling 2TB per day.",
  followUps: ["What would you do differently if you rebuilt it today?", "How did you know it was working?"],
  prepareWith: "Senior Backend Engineer, Northwind Systems",
  watchOut: "You have never named the failure mode you designed against.",
};

/* Four answers that a coach must not treat the same way. */
const ANSWERS = {
  strong: `At the time we were running a reconciliation pipeline on Kafka that had started dropping behind during month-end. My job was to get it back under an hour. So I sharded the topic by merchant and introduced idempotency keys, because the alternative — bigger consumers — would have hit the same partition ceiling within a quarter. That took us from about six hours to forty minutes, which meant finance closed the books on the same day for the first time.`,

  vague: `So yeah, we had various issues with the system and I basically worked on improving things. I mean the team was kind of struggling with some of the throughput stuff and I guess I helped out where I could. It ended up being a lot better afterwards and people were happy with it, so that was good.`,

  offTopic: `I led a redesign of our onboarding funnel. We ran an experiment across four thousand users, and I rewrote the signup form in React with a progressive disclosure pattern. Conversion went from eleven percent to seventeen percent over six weeks, which meant roughly two hundred extra activations a month.`,

  short: `We used Kafka and it worked well.`,
};

function main() {
  console.log("\nINTERVIEW COACHING");
  console.log("=".repeat(78));

  const results = Object.fromEntries(
    Object.entries(ANSWERS).map(([key, text]) => [key, evaluateAnswer(QUESTION, text)]),
  );

  for (const [key, evaluation] of Object.entries(results)) {
    console.log(`\n${key}  overall ${evaluation.overall}  relevance ${evaluation.relevance}`);
    console.log("-".repeat(78));
    for (const s of evaluation.strengths) console.log(`   + ${s}`);
    for (const i of evaluation.improvements) console.log(`   - ${i}`);
    for (const m of evaluation.missedOpportunities ?? []) console.log(`   ! ${m}`);
    for (const d of evaluation.drills ?? []) console.log(`   > ${d.title}: ${d.instruction.slice(0, 90)}…`);
  }

  console.log(`\n${"=".repeat(78)}`);
  console.log("Assertions");
  console.log("-".repeat(78));

  /* ------------------------------------------------------- Ordering --- */

  check(
    "a specific, quantified, on-topic answer beats a vague one",
    results.strong.overall > results.vague.overall + 20,
    `${results.strong.overall} vs ${results.vague.overall}`,
  );

  check(
    "a fluent answer to a different question is penalised",
    results.offTopic.overall < results.strong.overall,
    `off-topic ${results.offTopic.overall} vs on-topic ${results.strong.overall}`,
  );

  check(
    "relevance separates the off-topic answer from the on-topic one",
    (results.offTopic.relevance ?? 100) < (results.strong.relevance ?? 0),
    `${results.offTopic.relevance} vs ${results.strong.relevance}`,
  );

  check(
    "a one-line answer is not assessable",
    results.short.overall === 0,
    `got ${results.short.overall}`,
  );

  /* ---------------------------------------------- Feedback is theirs --- */

  const allLines = (key: keyof typeof ANSWERS) => [
    ...results[key].strengths,
    ...results[key].improvements,
  ];

  /*
   * The core assertion. A quoted fragment must appear in the answer — that is
   * what makes the line about this candidate rather than about candidates.
   */
  for (const key of ["strong", "vague", "offTopic"] as const) {
    const lines = allLines(key);
    const quoting = lines.filter((line) => {
      const quotes = [...line.matchAll(/[“"]([^”"]{2,60})[”"]/g)].map((m) => m[1]);
      return quotes.some((q) =>
        ANSWERS[key].toLowerCase().includes(q.toLowerCase().trim()),
      );
    });
    check(
      `${key}: feedback quotes the answer back`,
      quoting.length > 0,
      `none of ${lines.length} lines quoted the answer`,
    );
  }

  check(
    "two different answers do not receive the same feedback",
    allLines("strong").join("|") !== allLines("vague").join("|"),
  );

  check(
    "the vague answer is told which words were vague",
    allLines("vague").some((l) => /various|some|kind of|basically|i guess|i mean|so yeah/i.test(l)),
    allLines("vague").join(" / ").slice(0, 120),
  );

  check(
    "the strong answer is credited with the figures it gave",
    results.strong.strengths.some((s) => /six hours|forty minutes|\d/.test(s)),
    results.strong.strengths.join(" / ").slice(0, 120),
  );

  /* --------------------------------------------- Missed opportunities --- */

  check(
    "an answer that ignores the CV material it was built on is told so",
    (results.offTopic.missedOpportunities ?? []).length > 0,
  );

  check(
    "an answer that uses its CV material is not accused of missing it",
    (results.strong.missedOpportunities ?? []).every(
      (m) => !/reconciliation pipeline on Kafka/i.test(m),
    ),
    (results.strong.missedOpportunities ?? []).join(" / ").slice(0, 120),
  );

  /* ------------------------------------------------------- The rewrite --- */

  for (const key of ["strong", "vague"] as const) {
    const rewrite = results[key].improvedAnswer ?? [];
    const invented = rewrite
      .filter((line) => line.source === "yours")
      .filter((line) => !ANSWERS[key].includes(line.text));
    check(
      `${key}: the rewrite invents nothing`,
      invented.length === 0,
      invented.map((l) => l.text).join(" | ").slice(0, 140),
    );
    check(
      `${key}: gaps in the rewrite are marked, not filled`,
      rewrite
        .filter((line) => line.source === "missing")
        .every((line) => line.text.startsWith("[") && line.text.endsWith("]")),
    );
  }

  /* ---------------------------------------------------------- Drills --- */

  check(
    "the vague answer gets drills",
    (results.vague.drills ?? []).length > 0,
  );

  check(
    "at least one drill quotes the answer",
    (results.vague.drills ?? []).some((d) => {
      const quotes = [...d.instruction.matchAll(/[“"]([^”"]{2,40})[”"]/g)].map((m) => m[1]);
      return quotes.some((q) => ANSWERS.vague.toLowerCase().includes(q.toLowerCase().trim()));
    }),
    (results.vague.drills ?? []).map((d) => d.instruction).join(" / ").slice(0, 140),
  );

  check(
    "every drill says how long it takes",
    Object.values(results).every((r) => (r.drills ?? []).every((d) => d.minutes > 0)),
  );

  /* ------------------------------------------------------ No cheering --- */

  const CHEERLEADING =
    /\b(great job|well done|nice work|awesome|fantastic|excellent effort|keep it up|you're doing|good luck|don't worry)\b/i;
  check(
    "no generic encouragement anywhere",
    Object.values(results).every((r) =>
      [...r.strengths, ...r.improvements, ...(r.drills ?? []).map((d) => d.instruction)].every(
        (line) => !CHEERLEADING.test(line),
      ),
    ),
  );

  /* ------------------------------------------------------- Follow-ups --- */

  console.log("\nFollow-ups");
  console.log("-".repeat(78));

  const probeWeak = pickFollowUp(QUESTION, results.vague);
  const probeStrong = pickFollowUp(QUESTION, {
    ...results.strong,
    overall: 84,
  });
  const probeEmpty = pickFollowUp(QUESTION, results.short);

  console.log(`   weak answer   → ${probeWeak ?? "(none)"}`);
  console.log(`   strong answer → ${probeStrong ?? "(none)"}`);

  check("a weak answer draws a follow-up", probeWeak !== null);
  check(
    "the follow-up is one the question authored, never invented",
    probeWeak === null || QUESTION.followUps.includes(probeWeak),
    probeWeak ?? "",
  );
  check("a strong answer is left alone", probeStrong === null);
  check("an unassessable answer draws no follow-up", probeEmpty === null);

  /* --------------------------------------------------------- Debrief --- */

  console.log("\nSession debrief");
  console.log("-".repeat(78));

  const session: SimulationSession = {
    id: "sim_test",
    userId: "usr_test",
    analysisId: "anl_test",
    company: "Meridian Robotics",
    role: "Senior Backend Engineer",
    questionIds: ["q_kafka", "q_two"],
    turns: [
      {
        questionId: "q_kafka",
        question: QUESTION.question,
        answer: ANSWERS.vague,
        evaluation: results.vague,
        attempt: 1,
        at: new Date().toISOString(),
      },
      {
        questionId: "q_kafka",
        question: QUESTION.question,
        answer: ANSWERS.strong,
        evaluation: results.strong,
        attempt: 2,
        at: new Date().toISOString(),
      },
      {
        questionId: "q_two",
        question: "Tell me about a time you disagreed with a technical decision.",
        answer: ANSWERS.offTopic,
        evaluation: results.offTopic,
        attempt: 1,
        at: new Date().toISOString(),
      },
    ],
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
  };

  const debrief = buildDebrief(session);
  if (!debrief) {
    check("a completed session produces a debrief", false);
  } else {
    console.log(`   ${debrief.verdict}`);
    console.log(`   plan: ${debrief.plan.map((d) => d.title).join(" · ")}`);

    check("a completed session produces a debrief", true);
    check(
      "the debrief averages first attempts, not best attempts",
      debrief.average === Math.round((results.vague.overall + results.offTopic.overall) / 2),
      `got ${debrief.average}`,
    );
    check(
      "retrying a question is reported with both numbers",
      debrief.improvement !== null &&
        debrief.improvement.from === results.vague.overall &&
        debrief.improvement.to === results.strong.overall,
      JSON.stringify(debrief.improvement),
    );
    check(
      "the weakest dimension leads the list",
      debrief.dimensions.length > 1 &&
        debrief.dimensions[0].score <= debrief.dimensions[1].score,
    );
    check("the plan is not empty", debrief.plan.length > 0);
    check(
      "the plan has no duplicate drills",
      new Set(debrief.plan.map((d) => d.title)).size === debrief.plan.length,
    );
    check(
      "the verdict cites a number the candidate was shown",
      /\d/.test(debrief.verdict),
      debrief.verdict,
    );
    check(
      "the verdict is not encouragement",
      !CHEERLEADING.test(debrief.verdict),
      debrief.verdict,
    );
  }

  console.log(`\n${"=".repeat(78)}`);
  console.log(`${passed} passed, ${failed} failed`);
  if (failed === 0) console.log("\nEvery line of feedback is about the answer that was given.");
  process.exit(failed === 0 ? 0 : 1);
}

main();
