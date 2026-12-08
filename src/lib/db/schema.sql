-- HireLens schema.
--
-- Run once against a fresh database:
--   psql "$DATABASE_URL" -f src/lib/db/schema.sql
-- or paste it into the Supabase SQL editor. It is idempotent, so re-running it
-- is safe.
--
-- ## Why records are jsonb rather than thirty tables
--
-- An AnalysisResult is a deep, evolving document — seven dimensions, a
-- requirement row per listing line with its quoted evidence, interview
-- questions, company claims with their basis. Normalising it would mean a dozen
-- join tables and a migration every time the engine learns something, and
-- nothing in the product ever queries *into* an analysis: it is written whole
-- and read whole.
--
-- So each row keeps its full record in `data`, and promotes to real columns
-- only the fields something actually filters, sorts or joins on. Those columns
-- are the query surface; `data` is the payload.
--
-- The cost of this choice is that a promoted column can drift from the copy
-- inside `data`. Every write goes through one code path that sets both from the
-- same object, which is what keeps them honest.

create table if not exists users (
  id             text primary key,
  -- Lower-cased on write. Sign-in looks addresses up case-insensitively, and a
  -- unique index on the raw string would happily allow Ada@x.com and ada@x.com
  -- to be two accounts.
  email          text        not null unique,
  name           text        not null,
  password_hash  text,
  provider       text        not null default 'password',
  created_at     timestamptz not null,
  onboarded      boolean     not null default false,
  plan           text        not null default 'free',
  profile        jsonb,
  -- { fileName, uploadedAt, text, parsed } — the raw text is kept so a parser
  -- improvement can be re-applied to people who uploaded before it landed.
  cv             jsonb,
  -- The last imported LinkedIn export. The merged content lives in `cv`; this
  -- is the record of where it came from and when.
  --
  -- Added after the table shipped, so on an existing database:
  --   alter table users add column if not exists linkedin jsonb;
  linkedin       jsonb,
  -- Every CV the person keeps: { mainId, documents[] }. `cv` above stays the
  -- one new job checks read. Added after the table shipped; the alter below
  -- brings an existing database up to date when `npm run db:migrate` runs.
  cv_library     jsonb
);

alter table users add column if not exists cv_library jsonb;

create table if not exists analyses (
  id             text primary key,
  user_id        text        not null references users(id) on delete cascade,
  created_at     timestamptz not null,
  -- Per-record, so a schema bump can be applied lazily to the analyses someone
  -- actually opens rather than to every analysis in the database at boot.
  schema_version integer     not null default 1,
  data           jsonb       not null
);

create index if not exists analyses_user_created_idx
  on analyses (user_id, created_at desc);

create table if not exists applications (
  id             text primary key,
  user_id        text        not null references users(id) on delete cascade,
  -- Nulled rather than cascaded: losing an analysis should not silently delete
  -- the stage, notes and timeline the user maintained by hand.
  analysis_id    text        references analyses(id) on delete set null,
  stage          text        not null default 'saved',
  updated_at     timestamptz not null,
  data           jsonb       not null
);

create index if not exists applications_user_updated_idx
  on applications (user_id, updated_at desc);

create table if not exists simulations (
  id             text primary key,
  user_id        text        not null references users(id) on delete cascade,
  analysis_id    text,
  started_at     timestamptz not null,
  data           jsonb       not null
);

create index if not exists simulations_user_started_idx
  on simulations (user_id, started_at desc);

-- ===========================================================================
-- INTEGRATIONS
-- ===========================================================================
--
-- Same convention as everything above: promote to real columns only what is
-- filtered, sorted or joined on, and keep the payload in `data`.
--
-- One deviation from the design note worth recording: ciphertext is stored as
-- `text` holding base64 rather than as `bytea`. The value has to round-trip
-- identically through the Postgres backend and the JSON one, and base64 text
-- does that with no encoding step in either. `bytea` would have meant the JSON
-- backend inventing its own representation, which is exactly the divergence
-- `backend.ts` argues against.

create table if not exists connections (
  id                  text        primary key,
  user_id             text        not null references users(id) on delete cascade,
  provider            text        not null,
  provider_account_id text,
  scopes              text[]      not null default '{}',
  -- AES-256-GCM, base64 of: version(1) || iv(12) || tag(16) || ciphertext.
  access_token_enc    text,
  refresh_token_enc   text,
  expires_at          timestamptz,
  status              text        not null default 'active',
  sync_cursor         text,
  last_sync_at        timestamptz,
  connected_at        timestamptz not null,
  data                jsonb       not null default '{}',
  unique (user_id, provider)
);

-- A browser authorised to send job pages to an account.
--
-- `token_hash` is null while the row is waiting for its one-time code to be
-- exchanged, and `exchange_code_hash` is null afterwards. Exactly one of the
-- two is set at any moment, which is what makes an unexchanged consent
-- unusable as a credential.
create table if not exists device_tokens (
  id                  text        primary key,
  user_id             text        not null references users(id) on delete cascade,
  label               text        not null default 'Browser',
  token_hash          text        unique,
  exchange_code_hash  text        unique,
  exchange_expires_at timestamptz,
  created_at          timestamptz not null,
  last_used_at        timestamptz,
  revoked_at          timestamptz
);

create index if not exists device_tokens_user_idx
  on device_tokens (user_id, created_at desc);

-- Jobs that have arrived but have not been analysed.
create table if not exists job_leads (
  id           text        primary key,
  user_id      text        not null references users(id) on delete cascade,
  origin       text        not null,
  source       text,
  external_id  text,
  url          text,
  company      text,
  role         text,
  location     text,
  posted_at    timestamptz,
  captured_at  timestamptz not null,
  status       text        not null default 'new',
  analysis_id  text        references analyses(id) on delete set null,
  content_hash text,
  data         jsonb       not null
);

create index if not exists job_leads_user_status_idx
  on job_leads (user_id, status, captured_at desc);

-- Two ways the same job can arrive twice, so two ways to refuse it.
--
-- A partial unique index rather than a table constraint, because `external_id`
-- and `content_hash` are both nullable and a plain UNIQUE would let unlimited
-- null rows through — which is the one case that matters, since a capture with
-- neither is exactly the capture we cannot deduplicate.
create unique index if not exists job_leads_user_external_idx
  on job_leads (user_id, source, external_id)
  where external_id is not null;

create unique index if not exists job_leads_user_content_idx
  on job_leads (user_id, content_hash)
  where content_hash is not null;

-- Work that outlives the request that asked for it.
create table if not exists jobs (
  id         text        primary key,
  kind       text        not null,
  user_id    text        references users(id) on delete cascade,
  run_after  timestamptz not null,
  attempts   integer     not null default 0,
  status     text        not null default 'pending',
  locked_at  timestamptz,
  last_error text,
  payload    jsonb       not null default '{}',
  created_at timestamptz not null
);

-- Partial, because the claim query only ever looks at pending rows and this
-- keeps the index the size of the backlog rather than the size of history.
create index if not exists jobs_claim_idx
  on jobs (run_after)
  where status = 'pending';

-- Companies whose boards are polled on a schedule.
--
-- `next_run_at` rather than a cadence the reader has to interpret: the claim
-- query is then a plain index scan on one column, and pausing a search is
-- setting it to null rather than a special case in the query.
create table if not exists job_searches (
  id           text        primary key,
  user_id      text        not null references users(id) on delete cascade,
  label        text        not null,
  query        jsonb       not null,
  cadence      text        not null default 'daily',
  next_run_at  timestamptz,
  last_run_at  timestamptz,
  last_result  jsonb,
  created_at   timestamptz not null
);

create index if not exists job_searches_user_idx
  on job_searches (user_id, created_at desc);

-- Partial, so the sweep scans the backlog rather than the whole table.
create index if not exists job_searches_due_idx
  on job_searches (next_run_at)
  where next_run_at is not null;

-- One watch per company per person. Case-insensitive, because "Monzo" and
-- "monzo" are the same employer and two rows would poll the same board twice.
create unique index if not exists job_searches_user_company_idx
  on job_searches (user_id, lower(label));

-- Interviews found on a connected calendar.
--
-- Only events classified as interviews are ever written here. The rest of the
-- calendar is read, classified in memory and discarded — see `CalendarEvent`.
create table if not exists calendar_events (
  id                text        primary key,
  user_id           text        not null references users(id) on delete cascade,
  connection_id     text        not null references connections(id) on delete cascade,
  provider_event_id text        not null,
  starts_at         timestamptz not null,
  ends_at           timestamptz,
  summary           text,
  conferencing_url  text,
  -- Nulled rather than cascaded: losing an application should not silently
  -- delete the interview the person confirmed against it.
  application_id    text        references applications(id) on delete set null,
  match_state       text        not null default 'suggested',
  match_confidence  real,
  updated_at        timestamptz not null,
  data              jsonb       not null default '{}',
  unique (connection_id, provider_event_id)
);

create index if not exists calendar_events_user_start_idx
  on calendar_events (user_id, starts_at);

-- Rate-limit windows, shared by every server instance (src/lib/auth/limiter.ts).
--
-- `key` is the bucket name and a keyed hash of who is being counted, never an
-- email or IP address. Rows are tiny and short-lived; the daily cron deletes
-- windows that ended over an hour ago.
create table if not exists rate_limits (
  key      text        primary key,
  count    integer     not null,
  reset_at timestamptz not null
);

create index if not exists rate_limits_reset_idx on rate_limits (reset_at);

-- ## Row level security
--
-- Supabase publishes every table in `public` through its REST API, to anyone
-- holding the project's anon key. HireLens never uses that API: it connects
-- directly as the tables' owner, and an owner is not bound by row level
-- security. So enabling it here, with no policies, closes the REST door
-- completely — no row of a user, a CV or an analysis can be read or written
-- through it — and changes nothing for the app. On plain Postgres it is
-- equally harmless. Re-running it is safe.
alter table users enable row level security;
alter table analyses enable row level security;
alter table applications enable row level security;
alter table simulations enable row level security;
alter table connections enable row level security;
alter table device_tokens enable row level security;
alter table job_leads enable row level security;
alter table jobs enable row level security;
alter table job_searches enable row level security;
alter table calendar_events enable row level security;
alter table rate_limits enable row level security;
