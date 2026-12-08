/**
 * Score saved runs against the labels.
 *
 *   npx tsx evals/semantic/report.ts --set test
 *
 * Reads every evals/semantic/results/<set>-*.json and reports, for the engine
 * alone, the model alone and two hybrids:
 *
 *   accuracy        verdicts matching the label (or an allowed alternative)
 *   false proofs    said a role shows it, and it does not — the failure the
 *                   product promises never to make; traps counted separately
 *   missed proofs   a role shows it, and the verdict said otherwise
 *   listed mix-ups  "listed" for something absent, or the reverse — wrong, but
 *                   neither invents proof nor hides it
 *   calls           share of requirements sent to a model
 *
 * The hybrids, fixed before any run:
 *   H1  the engine's proof stands; everything it did not prove goes to the model
 *   H2  as H1, but a named skill (a taxonomy row) the CV never mentions stays
 *       absent without a call — word matching already knows the name is not there
 *
 * Wherever a call failed, every configuration uses the engine's verdict: that
 * is what production would show, and the failure is counted under errors.
 */

import fs from "node:fs";
import path from "node:path";
import type { Verdict } from "../../tests/fixtures/benchmark";
import { routed, type Policy } from "./judge";
import type { CaseResult } from "./run";

const args = process.argv.slice(2);
const setName = args[args.indexOf("--set") + 1] ?? "test";
const dirAt = args.indexOf("--dir");
const dir = path.resolve(dirAt >= 0 ? args[dirAt + 1] : "evals/semantic/results");

function verdict(policy: Policy, r: CaseResult): Verdict {
  if (!routed(policy, r.engine) || r.error || !r.ai.verdict) return r.engine.got;
  return r.ai.verdict;
}

const ok = (r: CaseResult, got: Verdict) => got === r.expect || r.alsoOk.includes(got);
const falseProof = (r: CaseResult, got: Verdict) => got === "shown" && r.expect !== "shown" && !r.alsoOk.includes("shown");
const missed = (r: CaseResult, got: Verdict) => r.expect === "shown" && got !== "shown" && !r.alsoOk.includes(got);
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "—");
const quantile = (values: number[], q: number) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
};

function summarise(label: string, results: CaseResult[]): string[] {
  const lines: string[] = [];
  const shownCases = results.filter((r) => r.expect === "shown");
  const traps = results.filter((r) => r.kind === "trap");
  const paraphrases = results.filter((r) => r.kind === "paraphrase" && r.expect === "shown");
  lines.push(`\n### ${label}\n`);
  lines.push("| | accuracy | false proofs | of which traps | missed proofs | paraphrase recall | listed mix-ups | calls |");
  lines.push("|---|---|---|---|---|---|---|---|");
  for (const policy of ["engine", "model", "H1", "H2"] as Policy[]) {
    const got = results.map((r) => verdict(policy, r));
    const correct = results.filter((r, i) => ok(r, got[i])).length;
    const fp = results.filter((r, i) => falseProof(r, got[i]));
    const trapFp = fp.filter((r) => r.kind === "trap").length;
    const miss = results.filter((r, i) => missed(r, got[i])).length;
    const para = paraphrases.filter((r) => verdict(policy, r) === "shown").length;
    const mixups = results.filter((r, i) => !ok(r, got[i]) && !falseProof(r, got[i]) && !missed(r, got[i])).length;
    const calls = results.filter((r) => routed(policy, r.engine)).length;
    lines.push(
      `| ${policy} | ${pct(correct, results.length)} (${correct}/${results.length}) | ${fp.length}${fp.length ? ` — ${fp.map((r) => r.key).join(", ")}` : ""} | ${trapFp}/${traps.length} | ${miss}/${shownCases.length} | ${para}/${paraphrases.length} | ${mixups} | ${pct(calls, results.length)} |`,
    );
  }
  const errors = results.filter((r) => r.error);
  const downgrades = results.filter((r) => r.ai.downgraded);
  const invalid = results.filter((r) => r.ai.invalidIds.length);
  const latency = results.filter((r) => !r.error).map((r) => r.latencyMs);
  const cost = results.reduce((sum, r) => sum + r.costUsd, 0);
  const served = [...new Set(results.map((r) => r.servedBy).filter(Boolean))].join(", ");
  lines.push("");
  lines.push(
    `Reliability: ${errors.length} failed call(s)${errors.length ? ` (${[...new Set(errors.map((r) => r.error))].join("; ")})` : ""}, ${downgrades.length} verdict(s) downgraded by the guard, ${invalid.length} with invented line ids. Served by: ${served || "—"}.`,
  );
  lines.push(
    `Latency per call: median ${(quantile(latency, 0.5) / 1000).toFixed(1)}s, p95 ${(quantile(latency, 0.95) / 1000).toFixed(1)}s. Spend: $${cost.toFixed(3)} for ${results.length} calls ($${(cost / Math.max(1, results.length)).toFixed(4)} each; ${Math.round(results.reduce((s, r) => s + r.inputTokens, 0) / Math.max(1, results.length))} input and ${Math.round(results.reduce((s, r) => s + r.outputTokens, 0) / Math.max(1, results.length))} output tokens on average).`,
  );
  const wrong = results.filter((r) => !ok(r, verdict("model", r)));
  if (wrong.length) {
    lines.push("", "Model verdicts that were wrong:");
    for (const r of wrong) {
      lines.push(`- \`${r.key}\` (${r.kind}): said **${verdict("model", r)}**, label ${r.expect}. “${r.requirement}” — ${r.ai.reason || r.error || ""}`);
    }
  }
  return lines;
}

function main() {
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((file) => file.startsWith(`${setName}-`) && file.endsWith(".json")).sort()
    : [];
  if (!files.length) {
    console.error(`No results for --set ${setName} in ${path.relative(process.cwd(), dir) || "."}: run evals/semantic/run.ts first.`);
    process.exit(1);
  }
  const out = [`# Semantic matching — ${setName} set`, "", `Generated ${new Date().toISOString().slice(0, 10)} from ${files.join(", ")}.`];
  for (const file of files) {
    const { meta, results } = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as { meta: { model: string; effort: string; ranAt: string }; results: CaseResult[] };
    out.push(...summarise(`${meta.model}, effort ${meta.effort} (${meta.ranAt.slice(0, 16)})`, results));
  }
  const text = out.join("\n");
  fs.writeFileSync(path.join(dir, `summary-${setName}.md`), text + "\n");
  console.log(text);
}

main();
