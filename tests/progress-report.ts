/**
 * The dashboard's progress model.
 *
 *   npx tsx --conditions=react-server tests/progress-report.ts
 *
 * The temptation this guards against is flattering the user. A dashboard that
 * says "you're improving!" whenever the recent average is higher is telling a
 * job seeker something they want to hear from evidence that does not support
 * it — the recent listings may simply have asked for less. Improvement is only
 * claimed where the *same* listing was measured twice, and the trend sentence
 * says out loud what it cannot prove.
 *
 * Also asserted: the attention list ranks by what is actually at stake, and
 * stops at three, because a fourth thing to do today is a fifth thing that will
 * not get done.
 */

import {
  attentionRows,
  improvementSignals,
  trendStatement,
  whereYouAre,
} from "../src/lib/progress";
import type { AnalysisResult, Application, Stage } from "../src/lib/types";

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

function analysis(
  id: string,
  company: string,
  score: number,
  createdAt: string,
  overrides: Partial<AnalysisResult> = {},
): AnalysisResult {
  return {
    id,
    createdAt,
    score,
    job: { company, title: "Senior Backend Engineer" },
    improvements: [{ title: "Add PostgreSQL to your Northwind role", delta: 8, effortMinutes: 15 }],
    skillRows: [],
    ...overrides,
  } as unknown as AnalysisResult;
}

function application(
  id: string,
  stage: Stage,
  analysisId: string | null,
  company = "Meridian Robotics",
): Application {
  return {
    id,
    analysisId,
    company,
    role: "Senior Backend Engineer",
    stage,
  } as unknown as Application;
}

function main() {
  console.log("\nDASHBOARD PROGRESS");
  console.log("=".repeat(78));

  /* ------------------------------------------------------ Improvement --- */

  console.log("\nWhat counts as improvement");
  console.log("-".repeat(78));

  /*
   * Different listings, rising scores. This must NOT be called improvement —
   * it is the case the module exists to refuse.
   */
  const differentListings = improvementSignals([
    analysis("a", "Acme", 40, "2026-01-01T00:00:00Z"),
    analysis("b", "Northwind", 60, "2026-02-01T00:00:00Z"),
    analysis("c", "Vantage", 80, "2026-03-01T00:00:00Z"),
  ]);
  check(
    "rising scores across DIFFERENT listings are not claimed as improvement",
    differentListings.length === 0,
    differentListings.map((s) => s.headline).join(" / "),
  );

  /* Same listing, re-analysed after a rewrite. This is the real thing. */
  const sameListing = improvementSignals([
    analysis("a", "Meridian Robotics", 52, "2026-01-01T00:00:00Z", {
      skillRows: [
        { canonical: "postgresql", skill: "PostgreSQL", importance: "required", match: "missing" },
        { canonical: "kafka", skill: "Kafka", importance: "required", match: "missing" },
      ],
    } as unknown as Partial<AnalysisResult>),
    analysis("b", "Meridian Robotics", 71, "2026-02-01T00:00:00Z", {
      skillRows: [
        { canonical: "postgresql", skill: "PostgreSQL", importance: "required", match: "strong" },
        { canonical: "kafka", skill: "Kafka", importance: "required", match: "partial" },
      ],
    } as unknown as Partial<AnalysisResult>),
  ]);

  for (const signal of sameListing) {
    console.log(`   ${signal.headline}`);
    console.log(`     ${signal.detail}`);
  }

  check("a re-analysed listing that scored higher is reported", sameListing.length > 0);
  check(
    "the improvement quotes both scores",
    sameListing.some((s) => /52/.test(s.headline) && /71/.test(s.headline)),
    sameListing[0]?.headline ?? "",
  );
  check(
    "the requirements that flipped are named",
    sameListing.some((s) => /PostgreSQL/.test(s.detail) && /Kafka/.test(s.detail)),
    sameListing.map((s) => s.detail).join(" | ").slice(0, 140),
  );

  /* A re-analysis that went *down* is not spun as progress. */
  const wentDown = improvementSignals([
    analysis("a", "Meridian Robotics", 71, "2026-01-01T00:00:00Z"),
    analysis("b", "Meridian Robotics", 52, "2026-02-01T00:00:00Z"),
  ]);
  check("a score that fell is not reported as an improvement", wentDown.length === 0);

  /* -------------------------------------------------------- The trend --- */

  console.log("\nThe trend sentence");
  console.log("-".repeat(78));

  check("under three scores there is no trend to state", trendStatement([60, 70]) === null);

  const rising = trendStatement([40, 45, 50, 70, 75, 80]);
  const flat = trendStatement([60, 62, 59, 61, 60, 63]);
  const falling = trendStatement([80, 78, 75, 55, 50, 48]);

  console.log(`   rising  → ${rising?.text}`);
  console.log(`   flat    → ${flat?.text}`);
  console.log(`   falling → ${falling?.text}`);

  check("a rising average is stated with both halves", Boolean(rising && rising.delta > 0));
  /*
   * The point of this check is the disclaimer, not the phrase.
   *
   * It read `/not proof/i`, and the plain-language pass replaced the noun
   * with the verb: the sentence now says "it does not prove your CV got
   * better", which is the same claim in words a reader uses. A test that
   * only knows one spelling of an idea fails the moment the idea is said
   * better, which is the wrong way round.
   */
  check(
    "a rising average is explicitly NOT called proof the CV improved",
    Boolean(rising && /not proof|does not prove|doesn't prove/i.test(rising.text)),
    rising?.text ?? "",
  );
  check("a flat trend is reported as flat", Boolean(flat && Math.abs(flat.delta) < 4));
  check(
    "a falling average is explained rather than alarmed about",
    Boolean(falling && /harder roles/i.test(falling.text)),
    falling?.text ?? "",
  );

  /* ----------------------------------------------------- Attention --- */

  console.log("\nWhat needs attention");
  console.log("-".repeat(78));

  const analyses = [
    analysis("anl_low", "Acme", 40, "2026-01-01T00:00:00Z", {
      improvements: [{ title: "Add Kubernetes", delta: 20, effortMinutes: 20 }],
    } as unknown as Partial<AnalysisResult>),
    analysis("anl_mid", "Northwind", 60, "2026-01-02T00:00:00Z", {
      improvements: [{ title: "Quantify the migration", delta: 6, effortMinutes: 10 }],
    } as unknown as Partial<AnalysisResult>),
    analysis("anl_none", "Vantage", 88, "2026-01-03T00:00:00Z", {
      improvements: [],
    } as unknown as Partial<AnalysisResult>),
    analysis("anl_int", "Kestrel", 70, "2026-01-04T00:00:00Z"),
  ];

  const rows = attentionRows(
    [
      application("app_low", "saved", "anl_low", "Acme"),
      application("app_mid", "saved", "anl_mid", "Northwind"),
      application("app_none", "saved", "anl_none", "Vantage"),
      application("app_int", "interview", "anl_int", "Kestrel"),
      application("app_rej", "rejected", "anl_low", "Rejected Co"),
      application("app_off", "offer", "anl_mid", "Offer Co"),
    ],
    analyses,
  );

  for (const row of rows) {
    console.log(`   ${String(row.urgency).padStart(3)}  ${row.company.padEnd(12)} ${row.reason}`);
    console.log(`        → ${row.action.label}`);
  }

  check("never more than three", rows.length <= 3, String(rows.length));
  check(
    "an interview stage outranks everything",
    rows[0]?.company === "Kestrel",
    rows[0]?.company ?? "none",
  );
  check(
    "among unsent applications, more recoverable points ranks higher",
    rows.findIndex((r) => r.company === "Acme") <
      rows.findIndex((r) => r.company === "Northwind"),
  );
  check(
    "an application with nothing recoverable is not listed",
    !rows.some((r) => r.company === "Vantage"),
  );
  check(
    "closed outcomes are never listed",
    !rows.some((r) => ["Rejected Co", "Offer Co"].includes(r.company)),
  );
  check(
    "every row states its reason in points or in stage",
    rows.every((r) => /point|stage/i.test(r.reason)),
    rows.map((r) => r.reason).join(" | ").slice(0, 140),
  );
  check(
    "a proper noun in the reason keeps its capital",
    rows.every((r) => !/add kubernetes/.test(r.reason)),
    rows.map((r) => r.reason).join(" | "),
  );

  check(
    "every row carries an action that is not a generic 'view'",
    rows.every((r) => r.action.label.length > 4 && !/^(view|open)$/i.test(r.action.label)),
  );
  check(
    "the interview row points at the simulator",
    rows[0]?.action.href.startsWith("/interview/"),
    rows[0]?.action.href ?? "",
  );

  /* --------------------------------------------------------- Where --- */

  console.log("\nWhere you are");
  console.log("-".repeat(78));

  const empty = whereYouAre([], []);
  const some = whereYouAre(
    [
      application("a", "saved", "anl_low"),
      application("b", "interview", "anl_int"),
      application("c", "rejected", "anl_mid"),
    ],
    analyses,
  );
  console.log(`   empty → ${empty}`);
  console.log(`   some  → ${some}`);

  check("an empty account is told what to do, not shown zeros", !/0/.test(empty), empty);
  check("the sentence counts live applications", /live application/i.test(some), some);
  /*
   * Same again, and this one was self-contradictory: it required the word
   * "conversation" while the pluraliser check eight lines below *banned*
   * "conversations", so the product could only pass by having exactly one.
   * "In conversation" was recruiter jargon anyway; the sentence now says
   * "at interview or later", which is the fact this check is for.
   */
  check(
    "the sentence names how many have reached an interview",
    /conversation|at interview/i.test(some),
    some,
  );

  /*
   * "14 still unsents" is what a pluraliser produces when it is handed an
   * adjective phrase instead of a noun. It shipped once.
   */
  check(
    "no phrase is mangled by the pluraliser",
    !/unsents|offerss|conversations\b/.test(some),
    some,
  );

  const VANITY = /\b(offers 0|0 offers|interviews 0)\b/i;
  check("no discouraging zero is stated as a headline figure", !VANITY.test(some), some);

  console.log(`\n${"=".repeat(78)}`);
  console.log(`${passed} passed, ${failed} failed`);
  if (failed === 0) {
    console.log("\nProgress is only claimed where the same thing was measured twice.");
  }
  process.exit(failed === 0 ? 0 : 1);
}

main();
