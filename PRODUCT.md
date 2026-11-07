# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Job seekers applying to many roles and mostly hearing nothing back. Many are
not native English speakers — the product's own wording has been rewritten
three times for this reason, and a word a reader has to decode is a product
defect, not a style choice.

They use the product in two genuinely different scenes, confirmed by the user:

- **Phone, on the spot.** They see a listing, want to know whether it is worth
  their evening, and check it there and then. The job is triage.
- **Laptop, later.** CV open in another tab, several jobs to get through, doing
  the actual rewriting. The job is reading and editing.

These are two shapes of one product, not one layout at two widths.

## Product Purpose

Read one job listing against one CV and say, requirement by requirement, which
ones the CV fails, which line of the CV each verdict came from, and what
rewriting each one is worth. Success is a person knowing what to change
tonight and roughly what it will buy them — not a score.

## Positioning

The working is shown. Every number resolves to a quoted line from the listing
and a quoted line from the CV, so a reader can check the verdict rather than
trust it. Scoring, parsing, company research and interview preparation are
deterministic code, not model calls — the same CV and listing always produce
the same answer, and the product runs with no API key configured.

## Operating Context

- Routes: Today (dashboard), Where to start, Applications (list and board),
  Compare, Jobs found for you, Practice (interview), Your CV, Settings, and the
  analysis itself with four views — Overview, CV, Interview, Company.
- An analysis is produced by pasting a listing; onboarding is a hard gate that
  ends by running the first one, so an account never reaches an empty
  dashboard.
- Stored analyses carry their own sentences, so engine copy changes need a
  `SCHEMA_VERSION` bump in `src/lib/db/store.ts` to reach existing users.
- Local development stores everything in `.data/hirelens.json`; production
  requires Postgres. `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_SUPPORT_EMAIL`
  must be set at build time or the production build fails by design.

## Capabilities and Constraints

- Score is 0–100, composed of seven weighted dimensions.
- Five requirement states, shared between the app and the marketing site as
  `MATCH_LABEL` in `src/lib/types.ts`: Proven in a job, Mentioned once,
  Listed not shown, Something similar, Not in your CV.
- Readiness per application is four steps; applications move through saved,
  preparing, applied, assessment, interview, final, offer, rejected.
- Next.js 16.3 App Router, React 19, TypeScript, Tailwind 3.4, `motion` v13.
- Light mode is a user constraint for this work. A dark theme exists in the
  tokens and must keep working.
- No model calls on the critical path. An "ask anything" feature would need
  `ANTHROPIC_API_KEY`, which is not configured.

## Brand Commitments

- **Name:** HireLens.
- **The blue is fixed: `#0356EB` = `hsl(219 97% 47%)`.** It is the mark's own
  colour and the product's accent; the user chose to match the app to the logo.
- **The mark** is three traced vector paths in `src/components/brand/logo.tsx`
  — an "h" whose crossbar has become a rising arrow. Not a raster.
- Everything else in the current look is the user's explicit anti-reference:
  she asked for the in-app UI to be rebuilt from zero and to be
  unrecognisable.
- Voice: plain, everyday English, one idea per sentence. "Evidence" is never a
  verb. "Listing" is "job" in anything a user reads.

## Evidence on Hand

- A real demo account seeded from `src/lib/demo/seed.ts`: twelve applications
  across twelve companies, two full analyses, one at interview stage.
- Real deterministic output — scores, requirement tables, quoted CV lines,
  rewrite suggestions — available for any pasted listing with no setup.
- Fifteen job-listing fixtures × seven CV fixtures in `tests/fixtures`, graded
  on eight specificity dimensions by `tests/insight-report.ts`.
- No customers, no testimonials, no press, no usage numbers. None of these may
  be invented.

## Product Principles

1. **Show the working.** Every figure resolves to a quoted line a reader can
   check. A number without its source is an opinion.
2. **Answer first, proof behind a door.** Say what to do, then make the
   evidence reachable — never make someone assemble the answer themselves.
3. **The figures on one screen must reconcile.** When a reader says the product
   is unclear, the usual cause is arithmetic that contradicts itself, not
   vocabulary.
4. **Plain words, or it does not ship.** The wording is the product for a
   reader whose first language is not English.
5. **Two scenes, two shapes.** Triage on a phone and rewriting at a laptop are
   different jobs and may be laid out differently.

## Accessibility & Inclusion

- WCAG AA contrast is enforced by `scripts/audit-contrast.mjs`, which samples
  the real painted pixel rather than walking the DOM. The current build passes
  at zero failures across sixteen routes, and that is the bar.
- Reduced motion ships with every animation, as a gentler variant rather than
  nothing; press feedback in particular is never removed, because it is the
  only confirmation a touch screen gives.
- Many readers are not native English speakers — see Users.
