# HireLens — Launch audit

Audit of the whole application for production readiness, performed 19 Sep 2026
against the `main` working tree. Each item names the defect, its severity,
where it lives, and its status. Marketing content is out of scope.

Severity: **P0** blocks launch (data loss, security, a wrong or fabricated
result on the primary flow). **P1** must be fixed soon after launch or needs a
manual step. **P2** is worth doing.

---

## Inventory

| Area | What exists |
| --- | --- |
| Routes (public) | `/`, `/example`, `/pricing`, `/contact`, `/privacy`, `/terms`, `/signin`, `/signup`, `/forgot`, `/reset` |
| Routes (app) | `/dashboard`, `/analyze`, `/analysis/[id]` (+ `/cv`, `/company`, `/interview`), `/applications` (+ `/board`, `/[id]`), `/compare`, `/interview` (+ `/[id]`), `/inbox`, `/settings`, `/profile`, `/onboarding`, `/extension/connect` |
| APIs | `/api/analyze` (streaming), `/api/cv`, `/api/interview`, `/api/search`, `/api/health`, `/api/linkedin`, `/api/extension/{token,capture}`, `/api/integrations/google` (+ `/callback`), `/api/cron/drain`, `/api/client-error` (new) |
| Storage | `StorageBackend` interface; Postgres (`pg`, `schema.sql`, 23 idempotent statements) in production; JSON file under `.data/` in development. Production refuses the file store unless `HIRELENS_UNSAFE_FILE_STORE=1`. Schema version 19 with rebuild-on-read. |
| Auth | Email + password (scrypt, min 10 chars), HMAC session cookie (`httpOnly`, `secure` in prod, `lax`, 30d), password reset (1h HMAC token), per-IP and per-account rate limits. No social login. |
| Billing | Free (1 analysis/month) vs Pro. Gates enforced server-side (`/api/analyze` 402, `/api/interview` 402). No payment provider; self-serve Pro is **off** in production unless `HIRELENS_SELF_SERVE_PRO=1`. |
| AI | Anthropic (`claude-opus-5`) for three phrasing tasks only — verdict, bullet rewrites, interview coaching — with deterministic fallbacks. Scores are computed by code. 60s timeout, 2 retries, refusal-safe. |
| Uploads | PDF/DOCX/TXT/MD ≤ 8 MB; text extracted in memory; nothing written to disk; raw text stored per user. |
| Integrations | Google Calendar (read-only events, encrypted refresh tokens), browser extension (device tokens), LinkedIn archive import, job discovery queue drained by cron. |
| Email | Resend for password reset; plain text; fails to a clear "could not send" state. |
| SEO | `metadataBase`, OpenGraph image, favicon, `robots.ts`, `sitemap.ts`, `not-found.tsx`, app routes `noindex`. |
| Security headers | CSP, HSTS (prod), `X-Frame-Options: DENY`, nosniff, Referrer-Policy, Permissions-Policy. |
| Tests | 19 deterministic suites under `tests/` + new `test:eval` (210-analysis invariant suite) + live suites for extension/inbox/discovery. |

---

## P0 — fixed

| # | Defect | Where | Fix |
| --- | --- | --- | --- |
| 1 | **Required requirements fragmented into phantom rows.** "Extensive AWS experience: EKS, IAM, VPC networking, and cost management" became five required rows; "Terraform at scale, with modules" produced a requirement called `modules`; "comfort reading and writing Go" produced `comfort reading`. A 13-year staff engineer naming the stack verbatim scored **70**. This is the "senior classified as adjacent" and "repeated findings" failure. | `src/lib/parsing/requirements.ts` | Elaboration after a requirement's head is recorded as **facets** of that requirement, never scored on its own. Known head → anything after `:`/including/such as/with is a facet. Phrase head → only examples are facets and they widen the head so any one proves it. Second lists on a line, generic heads ("IT languages like…"), and alternations are left alone. Ability-noun wreckage rejected. Same candidate now **74**, 14 rows instead of 25. |
| 2 | **Evidence quotes that were not in the CV.** The phrase matcher cited a role's title+company, or an entire role's bullets concatenated, as a "quote". 35 such quotes on the evaluation corpus. Credential evidence was assembled as "credential — institution". | `src/lib/scoring/engine.ts`, `src/lib/parsing/cv-parser.ts` | Search units keep their verbatim parts (`CvRole.heading`, `CvEducation.line`); a match is cited by the lines that carried the words. Invariant `verbatim-evidence` now holds on all 210 analyses. |
| 3 | **Fabricated numbers on unparseable input.** A CV with no dated roles scored "0 years against a 7+ year requirement"; a listing with zero requirements scored skills at 50 as if measured. | `src/lib/scoring/engine.ts` | Both are now unassessed (imputed, flagged `assessed:false`) with a rationale saying what to fix. |
| 4 | **Company detection.** "Harbour Analytics, Manchester (hybrid)" → Unknown company; a "You will" heading was returned *as* the company; "Join Ashcombe Legal, …" leaked the verb. | `src/lib/parsing/job-parser.ts` | Comma-composite headers; second-person headings (You will / You are / You bring / We offer…) recognised; introductions skipped in the comma path. |
| 5 | **Costs reported as 0.** Low-weight preferred requirements rounded to "costs 0 points", so the row's significance was unstated (the specificity guard flagged 6 of these). | `engine.ts`, `findings.ts`, `utils.ts` + 6 render sites | Tenth-of-a-point precision; `formatPoints` renders sub-point as "<1". Headline sums stay whole. |
| 6 | **Industry misclassification.** First keyword in list order anywhere in the text: one "security" bullet classified a satellite operator; every CV with a degree carried "education" as an industry; nursing/teaching/construction listings had no industry at all. | `src/lib/parsing/industries.ts`, `cv-parser.ts` | Ranked by position-weighted count across 27 sectors; CV industry read from roles/headline/summary only. |
| 7 | **Password-reset link printed to the server log in production** when no email provider is configured — a valid account-takeover credential in log retention. | `src/lib/email/send.ts` | Body is never logged in production; the condition is reported as an error and the UI already says the mail could not be sent. |
| 8 | **`NEXT_PUBLIC_SITE_URL` fell back to `localhost` in production builds** — sitemap, OpenGraph and reset-email links pointed at `localhost:3010`. (Fixed earlier this session.) | `src/lib/site.ts` | Fails closed at build; OAuth routes use the same resolver. |
| 9 | **Unbounded request bodies** on `/api/analyze` and the pasted-CV path of `/api/cv` — megabytes of "listing" would be parsed on the server. | both routes | 60k-character caps with a 413 / 400 and a hint. |
| 10 | **Prose first line taken as the job title** ("This Brightwave is looking for a rockstar engineer! role"). | `job-parser.ts` | Sentence-shaped lines rejected; title read from "looking for a …" prose in any case. |
| 11 | **Support address defaulted to a domain we don't own** (`hello@hirelens.app`) — printed in the privacy policy as the data-request contact. | `src/lib/brand.ts` | Fails closed at build in production; `NEXT_PUBLIC_SUPPORT_EMAIL` required. |
| 12 | **"Data modelling" reported missing for a CV that built data models.** British spelling doubles the consonant; the stemmer left `modell` against `model`, so a real match never met. Found on the customer walk's dashboard. | `src/lib/parsing/requirements.ts` | Doubled trailing consonants collapse after suffix stripping, on both sides. Pinned as a named regression. |

## P1 — fixed

| # | Item | Where | Fix |
| --- | --- | --- | --- |
| 12 | No error monitoring. Failures were `console.error` with no structure and no way to alert a person. | `src/lib/observability.ts`, `src/instrumentation.ts`, `src/instrumentation-client.ts`, `/api/client-error` | One structured JSON line per error to stderr; optional `ERROR_WEBHOOK_URL`; server errors via Next's `onRequestError`; client errors via a rate-limited, size-capped endpoint. Context is redacted by key — no CV text, tokens or cookies. Wired into the analysis pipeline, AI provider, DB pool, email, cron, OAuth callback, health. |
| 13 | Schema applied by hand (`psql -f`); health check said "ok" on a database with no tables. | `scripts/db-migrate.mjs`, `pg-backend.ts`, `/api/health` | `npm run db:migrate` (transactional, verifies every table); health reports `database: "unmigrated"` with the command to run. |
| 14 | Privacy policy omitted three real data flows: the email provider (receives your address for reset mail), Google Calendar (read-only events, encrypted token), the browser extension (page text you choose to send). | `src/app/(legal)/privacy/page.tsx` | Added factually, matching the code. |
| 15 | Taxonomy matched canonical keys as words: "query performance" → *Performance engineering*, "work with security" → *Security*. | `src/lib/parsing/taxonomy.ts` | Plain-word canonicals no longer match unless they are also the label or an alias (node/ml/saas/rest kept explicitly). |
| 16 | "Comfortable in a remote-first team" scored as a hard requirement; "3+ years building …" kept its duration prefix. | `requirements.ts` | Soft-trait list extended; years and duty-verb prefixes stripped. |
| 17 | The specificity guard's log said "dropped" for requirement rows it only flags. | `specificity.ts` | Log distinguishes dropped items from flagged rows. |
| 18 | Stored analyses would keep pre-fix numbers. | `store.ts` | `SCHEMA_VERSION` 18 → 19; every stored analysis is rebuilt on next read. |

## P1 — requires a manual step (documented in LAUNCH_CHECKLIST.md)

| # | Item |
| --- | --- |
| 19 | Rate limits count in process memory. Exact on one instance; on a multi-instance host each instance has its own window. Acceptable for launch; move to a shared store (Redis/KV) before scaling out. |
| 20 | Billing: no payment provider. Pro is arranged by email in production. Connecting Stripe means one webhook handler calling `setPlan` (`src/app/(app)/settings/plan-actions.ts`) with signature verification and idempotency on the event id — see checklist. Entitlements are already server-side, so nothing in the UI can unlock Pro. |
| 21 | Google Calendar requires OAuth consent-screen verification for users outside the test list. |
| 22 | Terms and privacy policy are written to match the code; they have not been reviewed by a lawyer. Jurisdiction, governing law and any statutory rights language need professional review before launch. |
| 23 | Database backups are the host's responsibility (Supabase/Neon/RDS all provide point-in-time recovery). Confirm it is enabled. |

## P2

| # | Item |
| --- | --- |
| 24 | CSP allows `'unsafe-inline'` scripts (needed by Next without nonces). Nonce-based CSP is the next hardening step (`next.config.ts` documents it). |
| 25 | `Technical leadership` phrase-matches nothing in a CV that says "Mentor four engineers and chair the platform RFC review" — an honest "no evidence" but a place a taxonomy entry with aliases (mentor, tech lead, RFC) would help. |
| 26 | The malformed-CV fixture (dates inside bullets, hyphenated line breaks) parses no roles. The result is now honest (unassessed) rather than wrong; a date-led bullet form in `parseRoles` would recover it. |
| 27 | Unused marketing components from the previous landing page remain in `src/components/marketing/` (hero-analysis, try-analysis, company-intel, interview-intel, interview-session, application-journey, convergence, specificity-demo, narrative-panels, scroll-narrative, hero-mockup). Safe to delete. |

---

## Verification performed

- `npm run test:eval` — 21 listings × 10 CVs = 210 deterministic analyses; invariants: requirements kept, importance kept, verbatim evidence, named skill never "missing", score = weighted dimensions, no duplicates, cost stated, specificity clean, text hygiene; plus named regressions for every failure mode in this audit. **All hold.**
- `npm test` — typecheck + 19 suites. See LAUNCH_CHECKLIST.md for the run.
- Production build with `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_SUPPORT_EMAIL` set; `next start` probed for headers, SEO surfaces, health.
- End-to-end customer walk on the running app — see LAUNCH_CHECKLIST.md.
