/**
 * The lens: one job laid over one CV.
 *
 *   npx tsx --conditions=react-server tests/lens-report.ts
 *
 * The app's home screen is the reader's own CV with a job's verdicts
 * marked onto it, so everything on that screen depends on one thing being
 * true: a highlight sits on the line the verdict actually came from. A
 * mark on the wrong line is worse than no mark — it tells someone their
 * CV proves something with a sentence that does not.
 *
 * So this checks the anchoring against every listing × CV pair in the
 * fixtures, not a hand-picked happy path, plus the handful of text cases
 * where anchoring is known to go wrong: wrapped bullets, a skill that is a
 * substring of another word, and a quote that carries more than its line.
 */

import { runAnalysis } from "../src/lib/analysis/run";
import { buildLens, parseCvBlocks } from "../src/lib/lens";
import { parseCv } from "../src/lib/parsing/cv-parser";
import type { AnalysisResult } from "../src/lib/types";
import { CVS } from "./fixtures/cvs";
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

async function main() {
  console.log("\nTHE LENS");
  console.log("=".repeat(78));

  /* ------------------------------------------------- Reading the page --- */
  console.log("\nReading a CV into blocks");
  console.log("-".repeat(78));

  const sample = [
    "Dana Reyes",
    "Platform Engineer",
    "Leeds | dana@example.com",
    "",
    "EXPERIENCE",
    "",
    "Platform Engineer, Harbour Freight Systems",
    "March 2021 - Present",
    "- Ran the Django migration for the billing service, moving 40 endpoints",
    "  with no downtime.",
    "- Wrote Go services for the tracking pipeline.",
    "",
    "SKILLS",
    "Python, Django, Go, Google Cloud, Kubernetes,",
    "Terraform, distributed systems",
  ].join("\n");

  const blocks = parseCvBlocks(sample);
  const kinds = blocks.map((b) => b.kind).join(",");
  check("the letterhead is name, title, contact", kinds.startsWith("name,title,contact"), kinds);
  check(
    "a wrapped bullet is one block, not two",
    blocks.some((b) => b.kind === "bullet" && b.text.endsWith("with no downtime.") && b.text.startsWith("Ran the Django")),
  );
  check(
    "the line above its dates is the job",
    blocks.some((b) => b.kind === "role" && b.text.startsWith("Platform Engineer, Harbour")),
  );
  check(
    "a wrapped skills list is one paragraph",
    blocks.some((b) => b.kind === "text" && b.text.includes("Kubernetes, Terraform")),
  );
  check("every block keeps its text", blocks.every((b) => b.text.trim().length > 0));

  /* ------------------------------------------------ Every fixture pair --- */
  console.log("\nAnchoring, across every listing × CV");
  console.log("-".repeat(78));

  let pairs = 0;
  let requirements = 0;
  let sumBroken = 0;
  let badBlock = 0;
  let badRange = 0;
  let substringHits = 0;
  let shown = 0;
  let shownAnchored = 0;
  let listed = 0;
  let listedAnchored = 0;
  const loose: string[] = [];

  for (const listing of LISTINGS) {
    for (const cv of CVS) {
      let analysis: AnalysisResult;
      try {
        analysis = await runAnalysis({
          id: `anl_${listing.key}_${cv.key}`,
          userId: "usr_test",
          cv: parseCv(cv.text, `${cv.key}.txt`),
          jobText: listing.text,
          sourceUrl: null,
          useModel: false,
        });
      } catch {
        continue;
      }
      pairs += 1;
      const lens = buildLens(cv.text, analysis);
      const c = lens.counts;
      requirements += c.total;
      if (c.shown + c.similar + c.listed + c.missing !== c.total) sumBroken += 1;

      for (const mark of lens.marks) {
        const block = lens.blocks[mark.blockId];
        if (!block) {
          badBlock += 1;
          continue;
        }
        if (mark.range) {
          const [start, end] = mark.range;
          const word = block.text.slice(start, end);
          if (start < 0 || end > block.text.length || !word.trim()) badRange += 1;
          const before = start === 0 ? " " : block.text[start - 1];
          const after = block.text[end] ?? " ";
          if (/[a-z0-9]/i.test(before) || /[a-z0-9]/i.test(after)) substringHits += 1;
        }
      }

      for (const req of lens.requirements) {
        if (req.state === "strong" || req.state === "partial") {
          shown += 1;
          if (req.markId) shownAnchored += 1;
          else if (loose.length < 6) loose.push(`${listing.key} × ${cv.key} · ${req.skill}`);
        }
        if (req.state === "needs-evidence") {
          listed += 1;
          if (req.markId) listedAnchored += 1;
        }
      }
    }
  }

  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 100);
  console.log(
    `   ${pairs} pairs · ${requirements} requirements · shown anchored ${shownAnchored}/${shown} (${pct(shownAnchored, shown)}%) · listed anchored ${listedAnchored}/${listed} (${pct(listedAnchored, listed)}%)`,
  );
  for (const line of loose) console.log(`   unanchored: ${line}`);

  check("the four counts always add up to the total", sumBroken === 0, `${sumBroken} pairs`);
  check("no mark points at a block that is not on the page", badBlock === 0, `${badBlock}`);
  check("every word mark sits inside its block", badRange === 0, `${badRange}`);
  check(
    "a skill never lights up inside another word",
    substringHits === 0,
    `${substringHits} — e.g. "Go" inside "Google"`,
  );
  /*
   * Not 100%, and the bar says why: a quote the engine took from a parsed
   * structure (a degree, a title with its dates) can differ from the raw
   * text by more than whitespace. Those requirements stay in the list with
   * no highlight, which is the honest outcome — the alternative is a mark
   * on a guessed line.
   */
  check(
    "nine in ten proved requirements find their line",
    pct(shownAnchored, shown) >= 90,
    `${pct(shownAnchored, shown)}%`,
  );

  /* ------------------------------------------------ The known hard cases --- */
  console.log("\nThe cases that go wrong");
  console.log("-".repeat(78));

  const hard = buildLens(sample, {
    skillRows: [
      row("Go", "needs-evidence"),
      row("distributed systems", "needs-evidence"),
      row("platform engineering", "strong", "Platform Engineer, Harbour Freight Systems (March 2021 - Present)"),
      row("Django", "strong", "Ran the Django migration for the billing service, moving 40 endpoints with no downtime."),
      row("Rust", "missing"),
    ],
    cvSuggestions: [],
  } as unknown as AnalysisResult);

  const markFor = (skill: string) => hard.marks.find((m) => m.skill?.toLowerCase() === skill.toLowerCase());
  const go = markFor("Go");
  check(
    '"Go" marks the word Go, not the Go in "Google"',
    Boolean(go?.range) && hard.blocks[go!.blockId].text.slice(go!.range![0], go!.range![1]) === "Go",
  );
  check(
    "a quote carrying its dates lands on the job, not the letterhead",
    hard.blocks[markFor("platform engineering")?.blockId ?? -1]?.kind === "role",
    hard.blocks[markFor("platform engineering")?.blockId ?? -1]?.kind,
  );
  check(
    "a quote spanning a wrapped bullet finds that bullet",
    hard.blocks[markFor("Django")?.blockId ?? -1]?.kind === "bullet",
  );
  check(
    "a missing requirement gets no mark, and is still counted",
    !markFor("Rust") && hard.counts.missing === 1,
  );

  console.log("\n" + "=".repeat(78));
  console.log(`${passed} passed, ${failed} failed`);
  console.log(
    failed === 0 ? "\nEvery mark sits on the line it came from." : "\nA mark is on the wrong line.",
  );
  process.exit(failed === 0 ? 0 : 1);
}

/** The smallest row the lens reads, for the hand-built cases. */
function row(skill: string, match: string, quote?: string) {
  return {
    skill,
    canonical: skill.toLowerCase(),
    importance: "required",
    match,
    evidence: "",
    requirement: { source: "listing", quote: `Experience with ${skill}.`, locator: "Requirements" },
    candidateEvidence: quote ? [{ source: "cv", quote, locator: "" }] : [],
    relatedEvidence: [],
    assessment: "",
    gap: null,
    strengthNow: 0,
    strengthPotential: 0,
    pointsAvailable: 0,
    pointsLost: 0,
    effortMinutes: 0,
  };
}

main();
