# Meaning-based matching: the evaluation

An investigation, not a feature. Nothing here is imported by the app, no
production code calls a model, and no provider has been chosen.

## What it tests

A model reads the CV as a numbered table of lines and the X-Ray's requirement
rows, and answers each with **shown**, **listed** or **absent** plus the ids of
the lines it relied on. It never writes CV text. A guard in code then holds
whatever the model says:

- it can only cite lines we built from the CV; an invented id is dropped
- **shown** needs a job, project or title line; a skills list or summary only
  ever makes it **listed**
- a qualification is shown only by an education or certificate line
- verdicts are only ever lowered, never raised

So the model cannot invent evidence, and a related skill cannot become proof
unless a line of the CV says it was done.

## Files

| file | what |
|---|---|
| `judge.ts` | CV line table, prompt, JSON schema, the guard, routing rules, the call |
| `heldout.ts` | 47 labelled cases across 15 fields, written before any prompt and never tuned on |
| `run.ts` | runs one model over a set and saves every answer |
| `report.ts` | accuracy, false proofs, missed proofs, latency, spend; engine vs model vs hybrids |
| `pairs.ts` + `xray-cost.ts` | full-length CV × listing pairs: what a whole X-Ray costs and how long it takes |
| `tests/semantic-guard-report.ts` | the guard and the routing, offline, in `npm test` |

The dev set (`--set dev`) is the tuned benchmark in `tests/fixtures/benchmark.ts`:
the only set the prompt may be changed against. The test set (`--set test`) is
the engine's held-out cases plus `heldout.ts`: run once per configuration.

## The engine's baseline on the test set (no AI)

77 cases, unchanged between the two runs (same content hash). Measured with
`report.ts`'s definitions on each commit:

| | 2026-12-08 (`33cf9da`) | 2026-12-09 (`dca0055`) |
|---|---|---|
| accuracy | 66% (51/77) | 71% (55/77) |
| false proofs | 5 | **1** |
| missed proofs | 20/44 | 20/44 |
| paraphrase recall | 3/27 | 3/27 |

The four that went are the attribution and completion fix (`87fe337`): the
engine now reads whose work a line describes and whether a qualification is
finished.

- Kubernetes "worked closely with the platform team, who migrated our services to Kubernetes" — someone else did it. **Fixed.**
- machine learning in production, from a certificate and a Kaggle entry. **Fixed.**
- QTS, from "working towards QTS". **Fixed.**
- hands-on SEO, from writing posts "from briefs supplied by the SEO agency". **Fixed.**
- end-to-end recruitment, from "scheduled interviews for the hiring managers". **Still a false proof.**

Honest caveat: the fix's categories were chosen after seeing these failures,
so the gain here is not fully independent. The independent measure is
`ATTRIBUTION_CHECK` in `tests/fixtures/attribution.ts`, written before the
rules and never tuned on: 8/22 with 12 false proofs before, 21/22 with 0
after.

Nothing changed for recall: the 20 missed proofs are paraphrases and
credentials the engine has no words for. That is the gap the model would have
to close.

The hybrids H1 and H2 keep the engine's proofs, so they keep its one false
proof too. Only routing every row to the model (or a hybrid that also lets the
model lower the engine's proofs) can remove it.

## Running it

Every run that is not `--dry-run` or a plain `xray-cost.ts` spends money.

Credentials: `ant auth login` (Claude Console, separate from claude.ai), or an
API key from https://platform.claude.com/settings/keys in `.env.eval.local`
(`ANTHROPIC_API_KEY=...`), which git ignores and the app never reads.

```
npx tsx evals/semantic/xray-cost.ts                                   # estimate, free
npx tsx evals/semantic/run.ts --set test --model haiku --dry-run      # estimate, free
npx tsx evals/semantic/run.ts --set test --model haiku                # ~$0.02
npx tsx evals/semantic/run.ts --set test --model opus                 # ~$0.85
npx tsx evals/semantic/xray-cost.ts --live --models haiku,sonnet,opus # under $1
npx tsx evals/semantic/report.ts --set test                           # free
```

Results land in `evals/semantic/results/`.
