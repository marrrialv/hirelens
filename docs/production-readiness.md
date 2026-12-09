# Production readiness audit — 2026-12-08

What was checked, what was fixed (with the commit), and what is still open.
Live state is read from `https://hirelens-wtum.vercel.app/api/health`, which
now reports the commit being served, so a deploy can be verified rather than
assumed.

## Needs you

| | what | why |
|---|---|---|
| 1 | **Apply the schema to production**: `npm run db:migrate` with the production `DATABASE_URL`, or paste `src/lib/db/schema.sql` into the Supabase SQL editor (idempotent; only creates what is missing, and turns on row level security). | Health reports `schema: behind`. Until it runs, rate limits are per-instance in production, and any other missing table breaks the feature that uses it. |
| 2 | Decide on an email provider for **password reset only** (not the digest). Exact settings, risks and steps: [`production-config.md`](production-config.md). | Production reports `emailConfigured: false`: reset mail reaches nobody, so a forgotten password is a locked account. |
| 3 | Set `TOKEN_ENCRYPTION_KEY` in Vercel if calendar sync should work in production. Steps: [`production-config.md`](production-config.md). | Production reports `tokenEncryptionConfigured: false`, so Google Calendar is not offered there (`dca0055`) rather than storing tokens in the clear. |

## Fixed

| area | finding | fix |
|---|---|---|
| Abuse of expensive endpoints | Limits counted per server instance, so the real limit was multiplied by the number running. | Shared Postgres counter, atomic upsert, keyed-hash identifiers; per-instance fallback if the database fails (`8479126`, `52f1025`). |
| Abuse / legitimate users | Watching a company, "check now" and calendar sync spent the analysis bucket, silently; per-address sign-in and reset limits could lock out an office or a mobile network. | Own buckets; per-address buckets looser than per-account ones (`8479126`). |
| Abuse | Search (reads every analysis per keystroke) and CV saves were unmetered. | Generous per-user limits (`8479126`). |
| Authentication | Sessions could not be revoked: a copied cookie stayed valid 30 days after a password reset. | Sessions carry a stamp of the password hash; a reset ends them on every device. Everyone is signed out once (`19c4606`). |
| Privacy | "Remove CV" cleared a pointer and left the full text in the library; library CVs could not be deleted at all. | Remove CV removes the text; archived CVs have "Delete permanently" (`0dd7d8b`). |
| Deletion | Postgres account deletion left two tables to the foreign-key cascade. | Every table named; a test fails if a new table holding user rows is not (`f9fe02c`, `0dd7d8b`). |
| Database failure | A stuck query could hold one of five pooled connections until the function died. | 15 s client-side query timeout (`f9fe02c`). |
| Server-side request forgery | The job-link fetcher checked a host's addresses, then let `fetch` resolve the name again to connect, so a DNS answer that changed in between reached a private address (replayed against the old code: it returned the private page). | The check runs inside the connection's own lookup: one resolution, every answer checked, only checked answers used. Wider address rules, port allow-list, 80-check regression test with real servers (`277a13c`). |
| Deploy verification | Health only touched `users`; a deploy needing an unmigrated table looked healthy, and the serving commit was unknowable. | Health reports schema current/behind, rate-limit mode, commit, email and token-encryption configuration (`ff60474`, `f9fe02c`). |

## Checked and sound

- **Authorisation**: every server action and route resolves the user server-side, and every query is scoped by `user_id` (directly, or through a scoped lookup).
- **OAuth**: Google state is signed, bound to the user, and matched against a cookie.
- **Secrets**: none in the repository; `.env*.local` ignored; production refuses to start without `SESSION_SECRET` and refuses cron without `CRON_SECRET` (fails closed). Without `TOKEN_ENCRYPTION_KEY` it runs, but never writes a calendar token (corrected 2026-12-09: this line used to say it refused to start).
- **Logs**: error reports redact sensitive keys and truncate values; production never logs reset links.
- **Uploads**: size caps on every body; the LinkedIn archive filters entries before inflating.
- **Headers**: CSP with `frame-ancestors 'none'`, X-Frame-Options, HSTS in production.
- **Demo vs production**: demo account and self-serve Pro are off in production (health); the JSON file store is refused there; plan upgrades are blocked server-side.

## Open risks

- **`/inbox` scores up to 100 waiting jobs on every render** (0.35–0.5 s CPU). Fine now; cache fits by listing and CV once people keep large backlogs.
- **No retention timer.** Analyses, leads and finished queue jobs are kept until the account is deleted, which the privacy policy states; finished `jobs` rows will grow.
- **Per-instance fallback** during a database outage lets each instance allow a fresh window. Deliberate: the alternative locks everyone out.
- **Semantic matching is not in production.** The deterministic engine made 5 false proofs on the 77-case held-out set; after the attribution fix (`87fe337`) it makes 1 (`evals/semantic/README.md`).
