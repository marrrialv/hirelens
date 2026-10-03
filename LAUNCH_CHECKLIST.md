# HireLens — Launch checklist

State of the application, after the production audit in
`LAUNCH_AUDIT.md`. This is the gate: what is fixed, what was tested, what is
still open, and what has to be configured by hand.

---

## Status: READY FOR PRODUCTION — with the manual configuration below

No P0 blocker remains in the code. Everything the software can enforce, it
enforces; the six items under "Configure before deploying" are external
services and secrets only a person with the accounts can supply, and the app
fails closed (refuses to build or start) rather than running without them.

---

## Re-verified 3 Oct 2026, against a production build

Everything below was run against `next build` + `next start`, not the dev
server. The app has changed a great deal since the 19 Sep audit — the whole
copy surface, the brand, the accent, and the figures on the analysis page —
so the gate was re-run end to end.

| Check | Result |
| --- | --- |
| `npm run build` | Clean. 35 routes, no warnings. |
| `npm test` (20 suites) | All pass: 210 analyses, 3,078 scoring invariants, 19 auth checks, 113 next-action checks. |
| `npm run typecheck`, `npm run lint` | 0 errors. |
| 14 public routes | All 200, including `/icon`, `/apple-icon`, `/opengraph-image`, `/robots.txt`, `/sitemap.xml`. |
| 8 protected routes, signed out | All redirect to `/signin`. |
| Sign up → CV → job → analysis | Works end to end on the production build; scored 71/100. |
| Console errors | Zero, every route. |
| Production guards | `/api/health` reports `demoAccount: false`, `selfServePro: false`. |
| Phone layout | Every route lays out at exactly 390px, no horizontal overflow. |

Open `/api/health` first thing after deploying: it reports the live backend,
whether the database answers, the origin the build was made with, and whether
the demo account and self-serve Pro are off.

### Found and fixed in this pass

- The three figures under the score implied a split of the missing points and
  did not add up — 12 of 28 points belonged to neither. Two are now counts of
  things, and a line accounts for all 28.
- The verdict and the recommendation quoted two different "best things to do"
  (worth 3 and 4 points) because they read from two different lists. Both now
  read from `triage`.
- Engine advice assumed software: a solicitor missing a bar admission was told
  to add "a migration, a project, an on-call rotation".
- Three of the four upgrade prompts named the wrong plan — the CV rewrite is
  Plus and said "Activate Pro" — and none stated a price.
- Tinted-card body text sat at 3.9–4.2:1, under AA, on the cards carrying
  "what to do now".

### Still marginal

Four small grey labels on tinted cards measure 3.9–4.4:1 against a 4.5:1
target. Legible, not compliant. Worth a pass; not a blocker.

---

## P0 blockers — all fixed

See `LAUNCH_AUDIT.md` §P0 for the detail of each. In one line each:

1. Requirement elaborations no longer become phantom required rows (facets).
2. Every quoted piece of evidence is a line the candidate actually wrote.
3. No fabricated numbers: unparseable input is unassessed and says why.
4. Company detection handles comma headers, second-person headings, introductions.
5. Sub-point costs are stated ("<1"), never "0".
6. Industry is ranked by where the words sit, across 27 sectors; degrees are not industries.
7. Password-reset links are never written to the production log.
8. `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_SUPPORT_EMAIL` fail closed at build.
9. Request bodies are bounded on the analyze and CV routes.
10. Prose first lines are not titles.
11. British "modelling"/"models" stem alike (found on the customer walk).

## P1 — fixed

Observability (structured errors + webhook + Next `onRequestError` + client
reports), `npm run db:migrate`, health reports an unmigrated schema, privacy
policy covers the email provider / Google Calendar / extension, taxonomy no
longer matches bare canonical keys, soft traits extended, schema version 19
rebuilds every stored analysis, three analysis sub-pages gained an `h1`, the
job textarea and CV file inputs gained labels, board move buttons are 28px.

## P1 — open, needs a person

| # | Item | What to do |
| --- | --- | --- |
| 1 | **Rate limits are per process.** Exact on one instance. | Fine to launch on a single instance. Before scaling out, move `src/lib/auth/rate-limit.ts` to a shared store (Redis / Vercel KV); the interface is three functions. |
| 2 | **Billing.** No payment provider; Pro is arranged by email. Entitlements are already enforced server-side, so nothing in the browser can unlock Pro. | When connecting Stripe: one webhook route that verifies the signature, is idempotent on `event.id`, and calls `setPlan(userId, "pro" \| "free")` in `src/app/(app)/settings/plan-actions.ts` on `checkout.session.completed` / `customer.subscription.deleted`. Keep `HIRELENS_SELF_SERVE_PRO` unset. |
| 3 | **Legal review.** Terms and privacy are accurate to the code but unreviewed. | A lawyer should confirm governing law, statutory-rights wording, and the data-retention period stated. |
| 4 | **Google Calendar** (optional feature). | Requires OAuth consent-screen verification for users outside your test list. Leave unconfigured to launch without it — Settings then says so plainly. |
| 5 | **Backups.** | Enable point-in-time recovery on the Postgres host. The app does not back itself up. |

## P2 — worth doing after launch

Nonce-based CSP; a taxonomy entry for technical leadership (mentor / tech lead
/ RFC); date-led bullets in `parseRoles`; deleting the unused marketing
components listed in the audit.

---

## Configure before deploying

Everything below is required unless marked optional. `.env.example` documents
each one with how to generate it.

| Variable | Where | Note |
| --- | --- | --- |
| `DATABASE_URL` | runtime | Postgres connection string. Then `npm run db:migrate`. |
| `SESSION_SECRET` | runtime | 32+ chars. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `TOKEN_ENCRYPTION_KEY` | runtime | 32 bytes (64 hex). Encrypts extension device tokens and Google refresh tokens. |
| `CRON_SECRET` | runtime | Bearer for `/api/cron/drain`; `vercel.json` schedules it every 15 minutes. |
| `NEXT_PUBLIC_SITE_URL` | **build** | `https://your.domain`. Automatic on Vercel. |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | **build** | A mailbox you read. Printed in the privacy policy. |
| `RESEND_API_KEY`, `EMAIL_FROM` | runtime | Password reset cannot deliver without them; the page says so. Verify the sending domain in Resend. |
| `ANTHROPIC_API_KEY` | runtime | Optional. Narrative wording only; scores never depend on it. |
| `ERROR_WEBHOOK_URL` | runtime | Optional. Where error records are POSTed. |
| `EXTENSION_IDS` | runtime | Optional. After `npm run extension:stamp -- https://your.domain` and loading the extension, its id. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | runtime | Optional. Calendar sync. |

Leave `HIRELENS_DEMO`, `HIRELENS_SELF_SERVE_PRO` and `HIRELENS_UNSAFE_FILE_STORE`
**unset** in production. `/api/health` reports all three.

### After the first deploy

1. Open `/api/health`. Expect `"status":"ok"`, `"backend":"postgres"`,
   `"database":"ok"`, `"demoAccount":false`, `"selfServePro":false`, and your
   origin. Any other value names what to fix.
2. Sign up, run one analysis, request a password reset and follow the email.
3. Confirm `https://your.domain/sitemap.xml` and `/robots.txt` show your domain.

---

## What was tested

### Automated
- `npm test` — typecheck + 19 deterministic suites: **pass** (exit 0).
- `npm run test:eval` — 210 analyses (21 listings × 10 CVs), invariants:
  requirements kept, importance kept, verbatim evidence, named skill never
  "missing", score = Σ dimensions, no duplicates, cost stated, specificity
  clean, text hygiene; named regressions for every audit finding: **all hold**.
- `npm run lint` — 0 errors.
- `npm run build` with `NEXT_PUBLIC_SITE_URL` + `NEXT_PUBLIC_SUPPORT_EMAIL`:
  **clean, no warnings**. Without either: **refuses**, naming the variable.

### Production server (`next start`, `NODE_ENV=production`)
- Public routes 200; `/does-not-exist` 404; app routes 307 → `/signin`.
- Headers: CSP (no `unsafe-eval`), HSTS, `X-Frame-Options: DENY`, nosniff,
  Referrer-Policy, Permissions-Policy; no `X-Powered-By`.
- `/api/health` correct; `/api/client-error` accepts a valid report (204, one
  structured log line) and drops an oversized one; `/api/analyze` 401
  unauthenticated; demo-account hint absent from `/signin`.
- Sitemap, robots and `og:image` carry the configured origin.

### End-to-end customer walk (real UI, headless Edge over DevTools)
signup → onboarding → CV (paste) → job (paste) → analysis (78/100, Acme
Robotics, findings rendered, clean text) → CV page gated on Free → Pro
activation (dev self-serve) → CV page unlocked → analysis cap lifted →
downgrade → gate restored → application tracked automatically → second
analysis refused 402 on Free → sign out → `/dashboard` redirects → sign in →
wrong password refused → reset requested → reset link used → new password
signs in → used link refused → second user onboarded → cannot open the first
user's analysis (404 page, nothing leaked) or its sub-routes → first account
deleted → its login refused. **Every step passed.**

### Responsive and accessibility
- Every product page (dashboard, applications, board, analyze, compare,
  interview, inbox, settings, profile, analysis + 3 sub-pages) at 1280×900 and
  390×780: no horizontal overflow, one `h1`, every control named, every field
  labelled, no interactive target under 24px (inline text links excepted).
- Landing page: skip link, heading order, reduced-motion rendering, hydration
  clean in both modes.

### Not tested here
- Safari (no macOS in this environment). The CSS used is standard; `svh`
  units and `[justify-content:safe_center]` are supported in Safari 15.4+ /
  16+.
- A real Postgres (no database in this environment). `db-migrate.mjs` and
  `pg-backend.ts` are exercised by `tests/` against the interface only.
- Live email delivery and Google OAuth (no credentials in this environment).

---

## Remaining risks

- The evaluation corpus is 21 listings and 10 CVs. It is broad in shape but
  not in industry depth; the invariants hold on it, and the taxonomy is
  software-leaning. Expect phrase-level misses on unusual industries; they
  surface as honest "no evidence found" rows rather than as fabrications.
- Model-written wording (verdict, rewrites, coaching) is guarded — refusals
  and timeouts fall back to deterministic text, rewrites that introduce facts
  are rejected — but the fallback copy is plainer than the model's.
- Single-instance rate limiting (above).
