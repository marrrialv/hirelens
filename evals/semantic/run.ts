/**
 * Run the meaning-based judge over a labelled set and save every answer.
 *
 *   npx tsx evals/semantic/run.ts --set dev  --model haiku --dry-run
 *   npx tsx evals/semantic/run.ts --set test --model opus  --effort low
 *
 *   --set       dev   the tuned benchmark (tests/fixtures/benchmark.ts): the
 *                     only set the prompt may be written against
 *               test  the engine's held-out set plus evals/semantic/heldout.ts:
 *                     run once per configuration, measured, never tuned on
 *   --model     opus | sonnet | haiku
 *   --effort    low | medium | high              (default low)
 *   --limit N   the first N cases only
 *   --dry-run   send nothing; print one prompt and a rough cost estimate
 *
 * This spends money on every run that is not a dry run. Credentials come
 * from ANTHROPIC_API_KEY — read from .env.eval.local if present, a file git
 * ignores and the app never reads, so the dev server cannot start making paid
 * calls by accident — or from an `ant auth login` sign-in.
 */

import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { BENCHMARK, HOLDOUT, type BenchCase, type Verdict } from "../../tests/fixtures/benchmark";
import { engineVerdict } from "../../tests/fixtures/benchmark-judge";
import { loadEnv } from "./env";
import { SEMANTIC_HELDOUT } from "./heldout";
import { MODELS, SYSTEM, guard, judgeRequirements, lineTable, userPrompt, type ModelKey } from "./judge";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] : undefined;
};
const setName = flag("set") ?? "dev";
const model = (flag("model") ?? "haiku") as ModelKey;
const effort = (flag("effort") ?? "low") as "low" | "medium" | "high";
const limit = Number(flag("limit") ?? Infinity);
const dryRun = args.includes("--dry-run");
const CONCURRENCY = 4;

if (!(model in MODELS)) throw new Error(`--model must be one of ${Object.keys(MODELS).join(", ")}`);
if (!["dev", "test"].includes(setName)) throw new Error("--set must be dev or test");

export interface CaseResult {
  key: string;
  origin: "benchmark" | "holdout" | "semantic-heldout";
  field: string;
  kind: string;
  requirement: string;
  expect: Verdict;
  alsoOk: Verdict[];
  engine: { got: Verdict; match: string | null; known: boolean };
  ai: {
    claimed: Verdict | null;
    verdict: Verdict | null;
    lines: { id: string; kind: string; text: string }[];
    reason: string;
    downgraded: boolean;
    invalidIds: string[];
  };
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  servedBy: string | null;
  error: string | null;
}

function casesFor(set: string): { c: BenchCase; origin: CaseResult["origin"] }[] {
  if (set === "dev") return BENCHMARK.map((c) => ({ c, origin: "benchmark" as const }));
  return [
    ...HOLDOUT.map((c) => ({ c, origin: "holdout" as const })),
    ...SEMANTIC_HELDOUT.map((c) => ({ c, origin: "semantic-heldout" as const })),
  ];
}

async function pool<T, R>(items: T[], size: number, work: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        out[index] = await work(items[index], index);
      }
    }),
  );
  return out;
}

async function main() {
  loadEnv(path.resolve(".env.eval.local"));
  const cases = casesFor(setName).slice(0, limit);
  const spec = MODELS[model];

  if (dryRun) {
    const first = cases[0];
    const table = lineTable(engineVerdict(first.c).cv);
    const prompt = userPrompt(table, [{ id: "R1", text: first.c.requirement }]);
    console.log(`--- system (${SYSTEM.length} chars) ---\n${SYSTEM}\n\n--- user ---\n${prompt}\n`);
    // Rough: about four characters a token for English. The real count comes
    // back in `usage` on a real run and is what the report uses.
    const chars = cases.reduce((sum, { c }) => sum + SYSTEM.length + userPrompt(lineTable(engineVerdict(c).cv), [{ id: "R1", text: c.requirement }]).length, 0);
    const inputTokens = chars / 4;
    const outputTokens = cases.length * 400; // verdict JSON plus thinking at low effort, a guess
    const estimate = (inputTokens * spec.input + outputTokens * spec.output) / 1_000_000;
    console.log(`${cases.length} cases on ${spec.id} (${effort}): ~${Math.round(inputTokens)} input tokens, ~${outputTokens} output — roughly $${estimate.toFixed(2)}. Nothing was sent.`);
    return;
  }

  const client = new Anthropic({ maxRetries: 2, timeout: 60_000 });
  const started = Date.now();
  const results = await pool(cases, CONCURRENCY, async ({ c, origin }, index): Promise<CaseResult> => {
    const engine = engineVerdict(c);
    const table = lineTable(engine.cv);
    const call = await judgeRequirements(client, model, effort, table, [{ id: "R1", text: c.requirement }]);
    const answer = call.judgements.get("R1");
    const guarded = answer ? guard(answer, table, c.requirement) : null;
    process.stdout.write(`${String(index + 1).padStart(3)}/${cases.length} ${c.key.padEnd(34)} ${guarded?.verdict ?? "ERROR"}${guarded?.downgraded ? ` (claimed ${guarded.claimed})` : ""}${call.error ? `  ${call.error}` : ""}\n`);
    return {
      key: c.key,
      origin,
      field: c.field,
      kind: c.kind,
      requirement: c.requirement,
      expect: c.expect,
      alsoOk: c.alsoOk ?? [],
      engine: { got: engine.got, match: engine.row?.match ?? null, known: Boolean(engine.row && !engine.row.canonical.startsWith("phrase:")) },
      ai: {
        claimed: guarded?.claimed ?? null,
        verdict: guarded?.verdict ?? null,
        lines: (guarded?.lines ?? []).map((line) => ({ id: line.id, kind: line.kind, text: line.text })),
        reason: answer?.reason ?? "",
        downgraded: guarded?.downgraded ?? false,
        invalidIds: guarded?.invalidIds ?? [],
      },
      inputTokens: call.inputTokens,
      outputTokens: call.outputTokens,
      costUsd: call.costUsd,
      latencyMs: Math.round(call.latencyMs),
      servedBy: call.servedBy,
      error: call.error,
    };
  });

  const dir = path.resolve("evals/semantic/results");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${setName}-${model}-${effort}.json`);
  const meta = { set: setName, model: spec.id, effort, ranAt: new Date().toISOString(), wallSeconds: Math.round((Date.now() - started) / 1000), concurrency: CONCURRENCY };
  fs.writeFileSync(file, JSON.stringify({ meta, results }, null, 1));
  const spent = results.reduce((sum, r) => sum + r.costUsd, 0);
  console.log(`\nSaved ${path.relative(process.cwd(), file)} — ${results.length} cases, $${spent.toFixed(3)} spent.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
