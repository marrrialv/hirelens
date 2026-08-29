/**
 * Company intelligence, judged on whether it knows anything.
 *
 *   npx tsx --conditions=react-server tests/company-report.ts
 *
 * Two failure modes, and the second is the dangerous one:
 *
 *   1. Saying what Google says. A paragraph describing what the company sells
 *      is not intelligence, it is an About page with extra steps.
 *   2. Inventing a hiring pattern. "Kubernetes is required in 100% of listings"
 *      computed from a single posting is arithmetically true, completely
 *      useless, and reads as research. That is fabrication, and it is the
 *      easiest thing here to do by accident.
 *
 * So the assertions are about denominators: a pattern must be a count over a
 * real corpus with more than one listing in it, and every number shown must be
 * checkable against the listings the count was taken from.
 */

import { parseJob } from "../src/lib/parsing/job-parser";
import { buildPatterns, describePatterns } from "../src/lib/research/patterns";
import type { AnalysisResult, ParsedJob } from "../src/lib/types";
import { LISTINGS } from "./fixtures/listings";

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

/** A stored analysis is mostly irrelevant here; only `job` is read. */
function asAnalysis(job: ParsedJob): AnalysisResult {
  return { job } as unknown as AnalysisResult;
}

/* Three postings from one employer, written to share some requirements. */
const ACME_A = parseJob(
  `Senior Backend Engineer - Acme Robotics
Berlin, hybrid

Requirements
- 6+ years building production backend services
- Strong Go
- Experience running Kubernetes in production
- PostgreSQL and data modelling
- Kafka for event streaming

Nice to have
- Terraform`,
  null,
);

const ACME_B = parseJob(
  `Staff Platform Engineer - Acme Robotics
Berlin

Requirements
- 8+ years of backend engineering
- Strong Go
- Kubernetes at scale
- Terraform and infrastructure as code

Nice to have
- PostgreSQL performance tuning`,
  null,
);

const ACME_C = parseJob(
  `Backend Engineer - Acme Robotics
Remote

Requirements
- 3+ years of backend experience
- Go or Rust
- Kubernetes fundamentals
- Familiarity with CI pipelines`,
  null,
);

function main() {
  console.log("\nCOMPANY INTELLIGENCE");
  console.log("=".repeat(78));

  /* --------------------------------------- A corpus of one says nothing --- */

  console.log("\nOne listing");
  console.log("-".repeat(78));

  const alone = buildPatterns(ACME_A, [asAnalysis(ACME_A)]);
  check(
    "a single listing produces no pattern at all",
    alone === null,
    alone ? JSON.stringify(alone.recurring.slice(0, 2)) : "",
  );

  const unrelated = buildPatterns(ACME_A, [
    asAnalysis(ACME_A),
    asAnalysis(parseJob(LISTINGS.find((l) => l.key === "pipe-header")!.text, null)),
  ]);
  check(
    "an unrelated employer and role does not become a corpus",
    unrelated === null,
    unrelated ? `${unrelated.scope}:${unrelated.corpus}` : "",
  );

  /* ------------------------------------------------- A real corpus --- */

  console.log("\nThree listings from one employer");
  console.log("-".repeat(78));

  const patterns = buildPatterns(ACME_A, [
    asAnalysis(ACME_A),
    asAnalysis(ACME_B),
    asAnalysis(ACME_C),
  ]);

  if (!patterns) {
    check("three listings from one employer form a corpus", false);
  } else {
    check("three listings from one employer form a corpus", true);
    check("the corpus is scoped to the company", patterns.scope === "company", patterns.scope);
    check("the denominator is the real listing count", patterns.corpus === 3, String(patterns.corpus));

    console.log(`   scope: ${patterns.scope} · ${patterns.scopeLabel} · n=${patterns.corpus}`);
    for (const entry of patterns.recurring) {
      console.log(
        `   ${entry.label.padEnd(28)} ${entry.count}/${entry.of}  required in ${entry.requiredIn}`,
      );
    }
    for (const line of describePatterns(patterns)) console.log(`   → ${line}`);

    /*
     * The core arithmetic assertion. Every count must be reproducible by
     * looking at the three listings — nothing may exceed the corpus, and
     * nothing may be reported that appears only once.
     */
    check(
      "no count exceeds the corpus",
      patterns.recurring.every((entry) => entry.count <= entry.of && entry.of === 3),
      patterns.recurring.map((e) => `${e.label} ${e.count}/${e.of}`).join(", "),
    );

    check(
      "nothing appearing once is reported as recurring",
      patterns.recurring.every((entry) => entry.count >= 2),
    );

    check(
      "requiredIn never exceeds the times it appeared",
      patterns.recurring.every((entry) => entry.requiredIn <= entry.count),
    );

    check(
      "a skill in all three listings is found",
      patterns.recurring.some((entry) => entry.count === 3),
      patterns.recurring.map((e) => `${e.label}:${e.count}`).join(", "),
    );

    check(
      "non-negotiable means required every time, not merely frequent",
      patterns.nonNegotiable.every((entry) => entry.requiredIn === entry.count),
    );

    /* Seniority is read from what the listings actually stated. */
    check(
      "stated experience floors are real numbers from the listings",
      patterns.seniority.yearsStated.every((years) => [3, 6, 8].includes(years)),
      JSON.stringify(patterns.seniority.yearsStated),
    );

    check(
      "listings that stated no floor are counted, not guessed at",
      patterns.seniority.silentOn + patterns.seniority.yearsStated.length === 3,
      `${patterns.seniority.silentOn} silent + ${patterns.seniority.yearsStated.length} stated`,
    );

    /*
     * Every sentence must carry its own denominator — a ratio, a count of
     * listings, or a year range. A claim about a corpus that does not say how
     * big the corpus is reads as authority it has not earned.
     */
    const CARRIES_ARITHMETIC =
      /\d+\s*\/\s*\d+|\d+ of \d+|other \d+ listing|\d+ listings|\d+ (to|year)/;
    const lines = describePatterns(patterns);
    check(
      "every described pattern shows its arithmetic",
      lines.every((line) => CARRIES_ARITHMETIC.test(line)),
      lines.find((line) => !CARRIES_ARITHMETIC.test(line)) ?? "",
    );

    check(
      "the corpus size is stated in the prose, not just the data",
      lines.some((line) => line.includes(String(patterns.corpus))),
    );
  }

  /* ------------------------------------- Role scope, different employers --- */

  console.log("\nSame role, different employers");
  console.log("-".repeat(78));

  const roleScoped = buildPatterns(ACME_A, [
    asAnalysis(ACME_A),
    asAnalysis(
      parseJob(
        `Senior Backend Engineer - Northwind Systems

Requirements
- 5+ years backend
- Strong Go
- Kubernetes in production`,
        null,
      ),
    ),
  ]);

  if (!roleScoped) {
    check("two employers hiring the same role form a role-scoped corpus", false);
  } else {
    check("two employers hiring the same role form a role-scoped corpus", true);
    check(
      "the scope is labelled as role, not company",
      roleScoped.scope === "role",
      roleScoped.scope,
    );
    check(
      "role scope is described as the market, not as the employer",
      describePatterns(roleScoped).some((line) => /roles like this one/i.test(line)),
      describePatterns(roleScoped)[0] ?? "",
    );
  }

  /* --------------------------------------------- Nothing invented --- */

  console.log("\nNo fabrication");
  console.log("-".repeat(78));

  const INVENTED =
    /\b(\d+%\s*(of candidates|pass|success|rejection)|hiring rate|acceptance rate|typically hires|usually rejects|recruiters (prefer|look for)|most applicants)\b/i;

  const everyLine = [
    ...(patterns ? describePatterns(patterns) : []),
    ...(roleScoped ? describePatterns(roleScoped) : []),
  ];
  check(
    "no hiring statistic is invented anywhere",
    everyLine.every((line) => !INVENTED.test(line)),
    everyLine.find((line) => INVENTED.test(line)) ?? "",
  );

  check(
    "no claim is made about what recruiters think",
    everyLine.every((line) => !/\brecruiter|hiring manager (will|wants)/i.test(line)),
  );

  console.log(`\n${"=".repeat(78)}`);
  console.log(`${passed} passed, ${failed} failed`);
  if (failed === 0) {
    console.log("\nEvery pattern is a count over listings that exist.");
  }
  process.exit(failed === 0 ? 0 : 1);
}

main();
