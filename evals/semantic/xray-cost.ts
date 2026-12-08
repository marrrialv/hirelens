/**
 * What a meaning-based X-Ray would cost, and how long it would take, at the
 * length real CVs and listings run to.
 *
 *   npx tsx evals/semantic/xray-cost.ts                          estimate; sends nothing
 *   npx tsx evals/semantic/xray-cost.ts --live --models haiku,sonnet,opus --effort low
 *
 * Each pair in pairs.ts goes through the same path as the analyse route
 * (trim → normalisePastedText → trim → parseJob, then scoreApplication), and
 * every requirement row the X-Ray would show becomes one line of one call: a
 * whole X-Ray is a single request, never one per requirement.
 *
 * Three ways of routing rows to the model (judge.ts → routed):
 *   model  every row
 *   H1     only rows the engine did not prove
 *   H2     as H1, minus named skills the CV never mentions
 *
 * Accuracy is not measured here — these pairs have no labels. It is measured
 * on the held-out set by run.ts and report.ts. What this adds is the price and
 * the wait, plus a list of every row the model would turn into proof, for a
 * person to read.
 *
 * --live spends money: about $0.04 a call on Opus at low effort, a tenth of a
 * cent on Haiku; the whole run (6 pairs × 3 routings × 3 models) under $1.
 */

import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { parseCv } from "../../src/lib/parsing/cv-parser";
import { parseJob } from "../../src/lib/parsing/job-parser";
import { normalisePastedText } from "../../src/lib/parsing/lines";
import { scoreApplication } from "../../src/lib/scoring/engine";
import type { SkillMatchRow } from "../../src/lib/types";
import { VERDICT } from "../../tests/fixtures/benchmark-judge";
import { loadEnv } from "./env";
import {
  MODELS,
  SYSTEM,
  guard,
  judgeRequirements,
  lineTable,
  routed,
  userPrompt,
  type CvLine,
  type EngineRow,
  type ModelKey,
  type Policy,
  type RequirementIn,
} from "./judge";
import { PAIRS, type Pair } from "./pairs";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] : undefined;
};
const live = args.includes("--live");
const models = (flag("models") ?? "haiku,sonnet,opus").split(",").map((m) => m.trim()) as ModelKey[];
const effort = (flag("effort") ?? "low") as "low" | "medium" | "high";
const ROUTINGS: Policy[] = ["model", "H1", "H2"];
for (const model of models) if (!(model in MODELS)) throw new Error(`unknown model ${model}`);

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

interface Prepared {
  pair: Pair;
  table: CvLine[];
  rows: { requirement: RequirementIn; engine: EngineRow; row: SkillMatchRow }[];
  score: number;
}

/** Exactly what the analyse route does with a pasted listing. */
function prepare(pair: Pair): Prepared {
  const cv = parseCv(pair.cv, `${pair.key}.txt`);
  const job = parseJob(normalisePastedText(pair.listing.trim()).trim(), null);
  const result = scoreApplication(job, cv);
  const perLine = new Map<string, number>();
  for (const row of result.skillRows) perLine.set(row.requirement.quote, (perLine.get(row.requirement.quote) ?? 0) + 1);
  const rows = result.skillRows.map((row, index) => ({
    row,
    // A listing line that became several rows ("Python and Go") is asked
    // about once per row, naming the row it stands for.
    requirement: {
      id: `R${index + 1}`,
      text: (perLine.get(row.requirement.quote) ?? 0) > 1 ? `${row.skill} — from "${row.requirement.quote}"` : row.requirement.quote,
    },
    engine: { got: VERDICT[row.match], match: row.match, known: !row.canonical.startsWith("phrase:") },
  }));
  return { pair, table: lineTable(cv), rows, score: result.score };
}

const quantile = (values: number[], q: number) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
};
const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);
const usd = (n: number) => (n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(3)}`);

interface Measured {
  pair: string;
  model: ModelKey;
  routing: Policy;
  sent: number;
  of: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  error: string | null;
  downgraded: number;
  invalidIds: number;
  /** Rows the engine did not prove that the guarded model calls shown. */
  newProof: { requirement: string; engine: string; lines: string[]; reason: string }[];
}

async function main() {
  loadEnv(path.resolve(".env.eval.local"));
  const prepared = PAIRS.map(prepare);

  console.log("\nPairs (words; rows the X-Ray shows; how many the engine already proves):\n");
  for (const p of prepared) {
    const proven = p.rows.filter((r) => r.engine.got === "shown").length;
    const h2 = p.rows.filter((r) => routed("H2", r.engine)).length;
    console.log(
      `  ${p.pair.key.padEnd(18)} CV ${String(words(p.pair.cv)).padStart(4)}w · listing ${String(words(p.pair.listing)).padStart(4)}w · ${String(p.rows.length).padStart(2)} rows · engine proves ${proven} · H1 sends ${p.rows.length - proven} · H2 sends ${h2}`,
    );
  }

  const measured: Measured[] = [];

  if (!live) {
    // Roughly four characters a token for English, and about 70 output
    // tokens per judgement (id, verdict, cited ids, one short reason). The
    // real figures come back in `usage` on a --live run.
    console.log("\nEstimate (nothing sent; ~4 chars a token, ~70 output tokens a row):\n");
    console.log("  model   routing  rows sent  input tok  output tok  $ per X-Ray (mean / max)");
    for (const model of models) {
      const spec = MODELS[model];
      for (const routing of ROUTINGS) {
        const per = prepared.map((p) => {
          const sent = p.rows.filter((r) => routed(routing, r.engine));
          if (!sent.length) return { sent: 0, of: p.rows.length, input: 0, output: 0, cost: 0 };
          const input = (SYSTEM.length + userPrompt(p.table, sent.map((r) => r.requirement)).length) / 4;
          const output = sent.length * 70;
          return { sent: sent.length, of: p.rows.length, input, output, cost: (input * spec.input + output * spec.output) / 1_000_000 };
        });
        const sent = per.reduce((s, x) => s + x.sent, 0);
        const of = per.reduce((s, x) => s + x.of, 0);
        console.log(
          `  ${model.padEnd(7)} ${routing.padEnd(8)} ${`${sent}/${of}`.padStart(9)}  ${String(Math.round(mean(per.map((x) => x.input)))).padStart(9)}  ${String(Math.round(mean(per.map((x) => x.output)))).padStart(10)}  ${usd(mean(per.map((x) => x.cost)))} / ${usd(Math.max(...per.map((x) => x.cost)))}`,
        );
      }
    }
    console.log("\nNothing was sent. Add --live to measure (spends money).");
    return;
  }

  const client = new Anthropic({ maxRetries: 2, timeout: 60_000 });
  for (const model of models) {
    for (const p of prepared) {
      for (const routing of ROUTINGS) {
        const sent = p.rows.filter((r) => routed(routing, r.engine));
        if (!sent.length) {
          measured.push({ pair: p.pair.key, model, routing, sent: 0, of: p.rows.length, inputTokens: 0, outputTokens: 0, costUsd: 0, latencyMs: 0, error: null, downgraded: 0, invalidIds: 0, newProof: [] });
          continue;
        }
        // One at a time, so latency is the latency a person would wait.
        const call = await judgeRequirements(client, model, effort, p.table, sent.map((r) => r.requirement));
        let downgraded = 0;
        let invalidIds = 0;
        const newProof: Measured["newProof"] = [];
        for (const r of sent) {
          const answer = call.judgements.get(r.requirement.id);
          if (!answer) continue;
          const guarded = guard(answer, p.table, r.requirement.text);
          if (guarded.downgraded) downgraded++;
          invalidIds += guarded.invalidIds.length;
          if (guarded.verdict === "shown" && r.engine.got !== "shown") {
            newProof.push({
              requirement: r.requirement.text,
              engine: r.row.match,
              lines: guarded.lines.map((line) => `${line.id} ${line.text}`),
              reason: answer.reason,
            });
          }
        }
        measured.push({
          pair: p.pair.key,
          model,
          routing,
          sent: sent.length,
          of: p.rows.length,
          inputTokens: call.inputTokens,
          outputTokens: call.outputTokens,
          costUsd: call.costUsd,
          latencyMs: Math.round(call.latencyMs),
          error: call.error,
          downgraded,
          invalidIds,
          newProof,
        });
        process.stdout.write(`  ${model.padEnd(7)} ${p.pair.key.padEnd(18)} ${routing.padEnd(6)} ${String(sent.length).padStart(2)} rows  ${usd(call.costUsd)}  ${(call.latencyMs / 1000).toFixed(1)}s${call.error ? `  ${call.error}` : ""}\n`);
      }
    }
  }

  const out: string[] = [];
  out.push(`# Cost and wait of a meaning-based X-Ray\n`);
  out.push(`Ran ${new Date().toISOString().slice(0, 10)} at effort \`${effort}\`, ${PAIRS.length} full-length pairs (pairs.ts), one request per X-Ray, sequential.\n`);
  out.push("| model | routing | rows sent | input tokens (mean) | output tokens (mean) | $ per X-Ray (mean) | $ per X-Ray (max) | wait median | wait p95 | errors | guard downgrades |");
  out.push("|---|---|---|---|---|---|---|---|---|---|---|");
  for (const model of models) {
    for (const routing of ROUTINGS) {
      const runs = measured.filter((m) => m.model === model && m.routing === routing);
      const called = runs.filter((m) => m.sent > 0);
      const waits = called.map((m) => m.latencyMs);
      out.push(
        `| ${model} | ${routing} | ${runs.reduce((s, m) => s + m.sent, 0)}/${runs.reduce((s, m) => s + m.of, 0)} | ${Math.round(mean(called.map((m) => m.inputTokens)))} | ${Math.round(mean(called.map((m) => m.outputTokens)))} | ${usd(mean(runs.map((m) => m.costUsd)))} | ${usd(Math.max(0, ...runs.map((m) => m.costUsd)))} | ${(quantile(waits, 0.5) / 1000).toFixed(1)}s | ${(quantile(waits, 0.95) / 1000).toFixed(1)}s | ${called.filter((m) => m.error).length}/${called.length} | ${runs.reduce((s, m) => s + m.downgraded, 0)} |`,
      );
    }
  }
  out.push("\n## Rows the model would turn into proof — read every one\n");
  out.push("The engine did not prove these; the model, after the guard, says a role shows them. Each is either a paraphrase the engine missed or a false proof.\n");
  for (const m of measured.filter((m) => m.routing === "model" && m.newProof.length)) {
    out.push(`### ${m.model} · ${m.pair}\n`);
    for (const proof of m.newProof) {
      out.push(`- **${proof.requirement}** (engine: ${proof.engine})  \n  cites ${proof.lines.join(" · ")}  \n  _${proof.reason}_`);
    }
    out.push("");
  }

  const dir = path.resolve("evals/semantic/results");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `xray-cost-${effort}.json`), JSON.stringify({ effort, ranAt: new Date().toISOString(), measured }, null, 1));
  fs.writeFileSync(path.join(dir, `xray-cost-${effort}.md`), out.join("\n"));
  console.log(`\n${out.join("\n")}`);
  console.log(`\nSpent ${usd(measured.reduce((s, m) => s + m.costUsd, 0))}. Saved evals/semantic/results/xray-cost-${effort}.{json,md}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
