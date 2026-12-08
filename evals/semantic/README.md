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

77 cases, measured 2026-12-08:

- accuracy 66% (51/77)
- **5 false proofs**: it says a role shows something it does not
  - Kubernetes "worked closely with the platform team, who migrated our services to Kubernetes" — someone else did it
  - machine learning in production, from a certificate and a Kaggle entry
  - QTS, from "working towards QTS"
  - hands-on SEO, from writing posts "from briefs supplied by the SEO agency"
  - end-to-end recruitment, from scheduling interviews
- missed proofs 20/44, paraphrase recall 3/27

The hybrids H1 and H2 keep the engine's proofs, so they keep these five too.
Only routing every row to the model (or a hybrid that also lets the model
lower the engine's proofs) can remove them.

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
