# From CV checker to career intelligence: audit and plan

December 2026. Written as the working plan for turning HireLens into the three-pillar
platform (Career DNA, Opportunity Radar, Career Gap Simulator). It records what the
audit found, the five improvements chosen, the order, and what is done.

## 1. Audit — what is true today

**What is strong, and worth building on.**

- The engine is deterministic and explainable: the same CV and listing give the same
  score, every number reconciles to its parts, and the AI only phrases what the engine
  found. Rewrites that introduce a fact the person never wrote are rejected.
- Evidence is quoted verbatim, with where it sits. A large invariant suite (24 reports)
  guards the product's honesty rules.
- Job discovery already exists (Greenhouse, Lever, Ashby public boards → an inbox), as do
  a CV library, LinkedIn import, calendar sync, an interview simulator with a
  deterministic rubric, and a progress/journey layer.

**What is weak, ranked by what it costs a user.**

| # | Finding | Evidence |
|---|---|---|
| 1 | **Accuracy was never measured.** The suites check invariants (no invented quote), not whether a verdict is right. | 6 hand-written matching cases in total. |
| 2 | **Matching was word overlap outside tech.** The taxonomy knows 61 skills, nearly all technologies. "Led a team of 8" did not show "managing a team". | Benchmark baseline: 63% accuracy, 39% recall on what a role shows. |
| 3 | **False proofs.** Six shared letters made "international" prove "internal audit"; "motion sensor firmware" proved "motion design"; under 4 years in software "showed" 8+ years. | 4 false proofs on the first benchmark run. |
| 4 | **Certificates were invisible.** Credentials were looked for only under Education, so a BLS certificate or driving licence under Certifications was "not found". | 3 benchmark failures. |
| 5 | **An invented comparison reached the AI prompt.** The "percentile" is a curve on the score; the "cohort" is 46 generated points. The verdict prompt said "stronger than ~N% of modelled profiles", inviting a model to claim the user beat N% of applicants. | `buildPositioning`, `writeVerdict`. |
| 6 | **No persistent understanding of the person.** Every X-Ray reads the CV from scratch; nothing accumulates across jobs. The profile is five onboarding fields. | `User.profile`. |
| 7 | **Leads are filtered by title words only.** Discovery never estimates fit, though the score costs no AI call. | `discovery/poll.ts`. |
| 8 | **Rate limits live in each server instance's memory.** On Vercel that is many short-lived instances, so sign-in throttling is far weaker than it reads. | `auth/rate-limit.ts`. |
| 9 | **AI cost.** Opus 5 at a 16k token cap for three short phrasing tasks; no per-user AI budget. | `ai/provider.ts`. |
| 10 | **International gaps.** English-only parsing; UK/EU CV headings ("Qualifications", "Licences", "Languages") unrecognised; `$` only. | `cv-parser.ts`. |
| 11 | **Not yet able to earn.** No payment processor, no product analytics, AI key not set in production. | `/api/health`. |

## 2. The five improvements

1. **Evidence Engine v2 — a trustworthy X-Ray.** Measure accuracy against human labels
   (with a held-out set), fix false proofs and blind spots, and add a meaning-based layer
   for paraphrase that can only cite verbatim, verified lines. *This is the moat: every
   competitor matches keywords; HireLens shows the line that proves it, and is measured.*
2. **Career DNA.** A persistent capability profile built from the CV and every X-Ray:
   each capability with its strongest proof, how recent, for how long, and what listings
   keep asking for that the CV does not show. The person can confirm or add evidence once,
   and every future X-Ray uses it. *The reason to keep the account between job searches.*
3. **Career Gap Simulator.** For a target role or a set of saved jobs: which missing
   capabilities block the most jobs, and what coverage each would unlock — computed by
   re-running the engine with that capability evidenced, not estimated. Paired with
   concrete ways to build the evidence.
4. **Opportunity Radar.** Score every discovered lead with the deterministic engine (no AI
   cost, no allowance spent), rank the inbox by fit, explain why, and surface adjacent
   titles the person's Career DNA supports. A weekly digest is the return loop.
5. **Platform for growth.** Rate limiting in Postgres, AI right-sized with a per-user
   budget and caching, locale-aware formatting, honest handling of non-English
   listings, then payments and analytics.

## 3. Order, and why

1 → 2 → 3 → 4 → 5, with the security fix in 5 pulled forward when convenient.

Accuracy first because the other three pillars are built on its verdicts: a profile of
wrong verdicts, a simulator of wrong gaps and a radar ranked by wrong fit would scale the
error. Career DNA next because the simulator and the radar both read it. Payments wait on
decisions only the founder can make (provider, legal entity, prices are set).

## 4. Status

**Stage 1 (Evidence Engine v2, deterministic part) — done.**

- `tests/fixtures/benchmark.ts`: 56 labelled cases across 14 fields, plus a 30-case
  held-out set never used for tuning. `npm run test:benchmark` fails on any false proof and
  on accuracy or recall below the floor; floors only rise.
- `src/lib/parsing/concepts.ts`: concepts for non-technical work, matched as phrases.
- Engine: certificates searched across the CV with levels compared; a requirement's own
  "N+ years" checked against the roles that show it; false-friend word families; compound
  two-word requirements must sit together; irregular verbs and two stemming bugs fixed.
- The percentile is gone from every screen and prompt, and a test keeps it out.
- AI moved to Claude Opus 5.5 (cheaper and current) with refusal fallbacks.

| | Before | After |
|---|---|---|
| Tuned set accuracy | 63% | 100% |
| Tuned set recall (what a role shows) | 39% | 97% |
| Held-out accuracy (honest estimate) | — | 90% |
| Held-out recall on paraphrase-heavy cases | — | 45% |
| False proofs (both sets) | 4 | 0 |

The held-out recall is the open problem: deterministic matching cannot know that "ran a
£250k events budget" is managing a budget without a growing list. The meaning-based layer
(next) closes that gap; it needs a decision on model and cost.

**Stage 2 (Career DNA) — done** (`src/lib/career-dna.ts`, `/dna`, `npm run test:dna`).

- Derived on every visit from the CV as re-parsed today and every X-Ray, never stored, so
  it cannot drift from either. Each capability carries the CV line that shows it, how long
  and how recently; credentials are listed separately; skills named but shown in no role
  are their own list.
- "What your search keeps asking for" counts each requirement once per job, however the
  listing worded it (`demandKey`), split into shown, not on the CV, and listed-not-shown.
- Not yet: confirming or adding evidence once for every future X-Ray. That needs a stored
  layer beside the CV and a rule for how it enters a verdict — a design decision, not a
  page.

**Stage 3 (Career Gap Simulator) — done** (`src/lib/gap-simulator.ts`, `/dna`,
`npm run test:simulator`).

- For each recurring gap, every recent job that asks for it is re-scored by the real
  engine with that requirement taken as shown (`scoreApplication(job, cv, { assume })`).
  The figures are the engine's: "before" equals the X-Ray, "after" moves the way the
  X-Ray would, and a test holds both. Nothing is written.
- Cost: the unchanged rows of a re-score reuse the baseline's classifications, and CV
  lines are tokenised once. On the demo account the simulation went from 194 ms to 25 ms
  and a plain X-Ray from 20 ms to 3 ms; every benchmark figure is unchanged.
- Not yet: specific ways to build each missing capability (a course, a project, a
  measurable bullet). Generic advice is worse than none; this wants per-capability
  guidance written and checked, or the AI layer.

**Stage 4 (Opportunity Radar, first part) — done** (`src/lib/radar.ts`, `/inbox`,
`npm run test:radar`).

- Every waiting job is scored against the CV before anyone spends an analysis on it, and
  the inbox is ranked by fit (or newest, by choice). The figure is the X-Ray's: the lead's
  text goes through exactly what the analyse route does with it, and a test holds the two
  equal. No model call, no allowance. Text the analyse route would refuse gets "No score",
  not a number.
- Each row says why, in the X-Ray's own words: "Your CV proves 2 of the 5 skills it
  requires", and what is not in the CV.
- Found while building it, and fixed in the X-Ray itself (schema 28): the taxonomy filed
  generic terms under vendors ("data pipelines" was Airflow, "data warehouse" Snowflake,
  BigQuery was Snowflake, "linear regression" was Jira); "Go or Python, and …" became two
  required rows; "containerised workloads" was asked twice; an on-call rota in a role did
  not show "owning an on-call rotation". Five benchmark cases pin these; the old code
  fails three of them with two false proofs.
- New X-Rays now score the CV as today's parser reads it (`readCv`), as Career DNA, the
  simulator and the schema rebuild already did, so a "before" can never disagree with
  the X-Ray it names.
- Not yet: adjacent titles from Career DNA, and a weekly digest — the digest needs an
  email provider, which is a decision for the founder.

What word matching still cannot do, seen on real data: "improving developer experience
measurably" against "cut average build time from 22 to 6 minutes". That is the
meaning-based layer, and the open decision is its model and cost.
