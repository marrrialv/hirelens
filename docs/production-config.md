# Production configuration: email and calendar tokens — 2026-12-09

Two settings are missing in production. Live state:
`https://hirelens-wtum.vercel.app/api/health` reports `emailConfigured: false`
and `tokenEncryptionConfigured: false`.

Neither needs a code change. Both are environment variables in Vercel →
Project → Settings → Environment Variables. A variable takes effect on the
**next deployment**, not on the one already running, so set them before a push
and then check `/api/health` on the new commit.

Do the database migration first. The reset-request limits (5 an hour per
address, 20 an hour per network) are per server instance until health shows
`rateLimits: shared`. With email switched on, those limits are what stop
someone using the reset form to flood a stranger's inbox from your domain.

---

## 1. Calendar token encryption — `TOKEN_ENCRYPTION_KEY`

### What it is

The key that encrypts Google Calendar refresh tokens before they are written
to the database (AES-256-GCM, `src/lib/crypto/secrets.ts`). Nothing else uses
it today: extension device tokens are hashed, not encrypted.

### Exact value

32 random bytes, as **64 hex characters** (or 44 base64 characters). A
passphrase is refused on purpose. Health now reports `true` only when the key
is set *and* well-formed.

### What happens without it

Production does not store calendar tokens at all. As of `dca0055`, Settings no
longer offers "Connect Google Calendar" when the key is missing or malformed.
Before that change, someone could grant access on Google's screen and then get
"failed" on the way back. No token was ever stored unencrypted.

Today Google is not configured in production either (`GOOGLE_CLIENT_ID` and
`GOOGLE_CLIENT_SECRET` are unset), so the key changes nothing visible on its
own. It is one of three settings calendar sync needs.

### Security implications

- **What it protects against:** the database getting out without the server:
  a leaked backup, a shared SQL prompt, an over-broad read replica. With the
  key outside the database, those leaks do not expose anyone's calendar.
- **What it does not protect against:** someone with the Vercel environment.
  The key lives there. Limit who has access to the Vercel project.
- **It cannot be changed casually.** There is no key rotation. A new or lost
  key makes every stored token unreadable, and every connected user has to
  reconnect (the app asks them to; nothing crashes). Keep a copy in your
  password manager before you paste it anywhere.
- **Never reuse `SESSION_SECRET`** or any other value. A separate key means a
  leak of one secret does not expose the other.

### Safe setup

1. Generate it straight into the clipboard, so it is never printed on screen
   or in a log:

   ```powershell
   node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))" | Set-Clipboard
   ```

2. Paste it into your password manager first, as "HireLens TOKEN_ENCRYPTION_KEY
   (production)".
3. Vercel → Environment Variables → add `TOKEN_ENCRYPTION_KEY`, environment
   **Production only**, and tick **Sensitive** so it cannot be read back.
4. Do not set the same value for Preview or Development. Development derives
   its own key. If Preview ever needs one, generate a different one.
5. Clear the clipboard (copy any other text).
6. After the next deploy: `/api/health` shows `tokenEncryptionConfigured: true`.

Do not paste the key into chat, a ticket, the repository, or `.env.example`.

---

## 2. Password-reset email — `RESEND_API_KEY` and `EMAIL_FROM`

### What it is

The only email the product sends is the password-reset link
(`src/lib/email/send.ts`). The code supports one provider, Resend, through its
HTTP API. No other provider is wired in.

### Exact values

| variable | value | secret? |
|---|---|---|
| `RESEND_API_KEY` | an API key from Resend, starting `re_` | yes |
| `EMAIL_FROM` | a sender on a domain you have verified in Resend, e.g. `HireLens <no-reply@mail.yourdomain.com>` | no |

Both must be set. With only one, the app behaves as if neither is.

### What happens without it

Production shows the reset form, and the page says plainly that the email could
not be sent. The link is **not** written to the logs in production, because the
link signs the holder in. So today a forgotten password is a locked account,
and support cannot help either.

### Decisions only you can make

- **A domain you control.** Resend only sends from a verified domain, and
  `vercel.app` cannot be verified. Its test sender delivers only to your own
  Resend account address, so it is no use for real users. If you don't own a
  domain yet, that is a purchase.
- **Signing up with Resend**, an external service. Check its current free-tier
  limits on its pricing page; password reset is low volume.

### Security implications

- **The API key can send mail as your domain.** If it leaks, it can be used for
  phishing that passes SPF and DKIM. Create it with **sending access only**,
  restricted to the one domain, and mark it Sensitive in Vercel. If it ever
  leaks, revoke it in Resend; a new key is a two-minute change.
- **The reset link is a credential.** It is valid for one hour and works once,
  because it is signed with `SESSION_SECRET` and your current password hash
  (changing the password kills it). A reset also signs out every other
  session. Production never logs it.
- **Resend sees the recipient's address and the link.** The privacy policy
  already lists "our email provider"; name Resend there once you choose it.
- **Don't send real mail from Preview builds.** Set the key for Production
  only. Unreviewed branch code should not be able to email users.
- **Domain records:** SPF and DKIM come from Resend's setup screen. Add a DMARC
  record too (`p=none` to start, then `quarantine`), so others cannot easily
  spoof the domain.

### Safe setup

1. Run the database migration and confirm `rateLimits: shared` (see above).
2. Resend → Domains → add a **subdomain** used only for sending (e.g.
   `mail.yourdomain.com`), so a reputation problem never touches your main
   domain's email.
3. Add the DNS records Resend lists at your DNS host. Wait until Resend shows
   the domain as Verified.
4. Resend → API Keys → create a key: permission **Sending access**, domain
   **only that one**. Copy it straight into Vercel as `RESEND_API_KEY`
   (Production only, Sensitive). Do not save it anywhere else; if lost, make a
   new one.
5. Add `EMAIL_FROM` in Vercel (Production), on the verified domain.
6. After the next deploy, check `/api/health` shows `emailConfigured: true`.
7. End-to-end check on your own account: request a reset → the mail arrives
   (check spam) → the link resets the password → the same link a second time
   is refused.

---

## What I need from you, in order

1. Migrate the production database (health: `schema: current`,
   `rateLimits: shared`).
2. If calendar sync should work in production: set `TOKEN_ENCRYPTION_KEY` as
   above. It also needs `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and Google's
   OAuth verification (`docs/google-oauth-verification.md`).
3. Decide on a sending domain and Resend, then set the two email variables.

After each, tell me and I'll check `/api/health` on the live deployment.
